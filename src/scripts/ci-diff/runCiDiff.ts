import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";

import { buildImportGraph, listGraphSourceFiles, readRepoFile } from "./buildImportGraph.js";
import { collectAffectedFiles } from "./collectAffectedFiles.js";
import { collectChangedFiles, runGit, type GitRunner } from "./collectChangedFiles.js";
import { uniqueSortedPaths } from "./normalizeRepoPath.js";
import { selectCiDiffChecks, type CiDiffChecks } from "./selectCiDiffChecks.js";

const COMMAND_CHUNK_SIZE = 40;

export type CommandRunner = (command: string, args: string[]) => number;

export type CiDiffDeps = {
  repoRoot: string;
  runGit: GitRunner;
  fileExists: (filePath: string) => boolean;
  listProjectFiles: () => string[];
  readFile: (filePath: string) => string | null;
  runCommand: CommandRunner;
  log: (message: string) => void;
};

function chunkItems<T>(items: T[], size: number): T[][] {
  if (items.length === 0) {
    return [];
  }

  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }
  return chunks;
}

export function runCommandChunks(
  runCommand: CommandRunner,
  command: string,
  prefixArgs: string[],
  files: string[],
): number {
  for (const chunk of chunkItems(files, COMMAND_CHUNK_SIZE)) {
    const status = runCommand(command, [...prefixArgs, ...chunk]);
    if (status !== 0) {
      return status;
    }
  }

  return 0;
}

export function runSelectedChecks(
  checks: Extract<CiDiffChecks, { mode: "diff" }>,
  deps: Pick<CiDiffDeps, "runCommand" | "log">,
): number {
  if (checks.prettierFiles.length > 0) {
    deps.log(`ci:diff format: ${checks.prettierFiles.length} file(s)`);
    const status = runCommandChunks(
      deps.runCommand,
      "npx",
      ["prettier", "--check"],
      checks.prettierFiles,
    );
    if (status !== 0) {
      return status;
    }
  } else {
    deps.log("ci:diff format: skip");
  }

  if (checks.eslintFiles.length > 0) {
    deps.log(`ci:diff lint: ${checks.eslintFiles.length} file(s)`);
    const status = runCommandChunks(deps.runCommand, "npx", ["eslint"], checks.eslintFiles);
    if (status !== 0) {
      return status;
    }
  } else {
    deps.log("ci:diff lint: skip");
  }

  if (checks.testFiles.length > 0) {
    deps.log(`ci:diff tests: ${checks.testFiles.length} file(s)`);
    const status = runCommandChunks(deps.runCommand, "npx", ["vitest", "run"], checks.testFiles);
    if (status !== 0) {
      return status;
    }
  } else {
    deps.log("ci:diff tests: skip");
  }

  if (checks.runBuild) {
    deps.log("ci:diff build: full tsc");
    return deps.runCommand("npm", ["run", "build"]);
  }

  deps.log("ci:diff build: skip");
  return 0;
}

function logList(log: (message: string) => void, title: string, files: string[]): void {
  log(`${title} (${files.length}):`);
  for (const filePath of files) {
    log(`  ${filePath}`);
  }
}

export function runCiDiff(deps: CiDiffDeps): number {
  const changedFiles = collectChangedFiles(deps.runGit);
  logList(deps.log, "ci:diff changed", changedFiles);

  const projectFiles = uniqueSortedPaths(deps.listProjectFiles());
  const graph = buildImportGraph({
    files: projectFiles,
    extraNodes: changedFiles.filter((filePath) => !projectFiles.includes(filePath)),
    readFile: deps.readFile,
  });
  const affectedFiles = collectAffectedFiles(changedFiles, graph.importedBy);
  const checks = selectCiDiffChecks({
    changedFiles,
    affectedFiles,
    projectFiles,
    fileExists: deps.fileExists,
  });

  if (checks.mode === "empty") {
    deps.log("ci:diff: no uncommitted changes");
    return 0;
  }

  if (checks.fullCiWarning) {
    deps.log(`ci:diff warning: ${checks.fullCiWarning}`);
  }

  logList(deps.log, "ci:diff affected", affectedFiles);
  logList(deps.log, "ci:diff tests", checks.testFiles);
  return runSelectedChecks(checks, deps);
}

export function resolveNpmCliPath(
  execPath = process.execPath,
  npmExecPath = process.env.npm_execpath,
): string {
  if (npmExecPath) {
    return npmExecPath;
  }

  return join(dirname(execPath), "node_modules", "npm", "bin", "npm-cli.js");
}

export function resolveNodeCliInvocation(
  command: string,
  args: string[],
  options: { execPath?: string; npmExecPath?: string } = {},
): { command: string; args: string[] } {
  const execPath = options.execPath ?? process.execPath;
  const npmCliPath = resolveNpmCliPath(execPath, options.npmExecPath ?? process.env.npm_execpath);

  if (command === "npm") {
    return { command: execPath, args: [npmCliPath, ...args] };
  }

  if (command === "npx") {
    return { command: execPath, args: [join(dirname(npmCliPath), "npx-cli.js"), ...args] };
  }

  return { command, args };
}

export function createDefaultCiDiffDeps(repoRoot = process.cwd()): CiDiffDeps {
  return {
    repoRoot,
    runGit: (args) => runGit(args, repoRoot),
    fileExists: (filePath) => existsSync(join(repoRoot, filePath)),
    listProjectFiles: () => listGraphSourceFiles(repoRoot),
    readFile: (filePath) => readRepoFile(repoRoot, filePath),
    runCommand: (command, args) => {
      const invocation = resolveNodeCliInvocation(command, args);
      const result = spawnSync(invocation.command, invocation.args, {
        cwd: repoRoot,
        stdio: "inherit",
        shell: false,
      });
      return result.status ?? 1;
    },
    log: (message) => {
      console.log(message);
    },
  };
}

function isDirectRun(): boolean {
  const entry = process.argv[1];
  if (!entry) {
    return false;
  }

  return pathToFileURL(entry).href === import.meta.url;
}

if (isDirectRun()) {
  try {
    process.exitCode = runCiDiff(createDefaultCiDiffDeps());
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`ci:diff failed: ${message}`);
    process.exitCode = 1;
  }
}
