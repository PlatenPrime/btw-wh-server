import { execFileSync } from "node:child_process";

import { uniqueSortedPaths } from "./normalizeRepoPath.js";

export type GitRunner = (args: string[]) => string;

export function parseGitNameOnly(output: string): string[] {
  return uniqueSortedPaths(
    output
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean),
  );
}

export function runGit(args: string[], cwd = process.cwd()): string {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

export function collectChangedFiles(runGitCommand: GitRunner = (args) => runGit(args)): string[] {
  const tracked = parseGitNameOnly(runGitCommand(["diff", "--name-only", "HEAD"]));
  const untracked = parseGitNameOnly(runGitCommand(["ls-files", "--others", "--exclude-standard"]));

  return uniqueSortedPaths([...tracked, ...untracked]);
}
