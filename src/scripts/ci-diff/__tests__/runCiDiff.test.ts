import { dirname, join } from "node:path";
import { describe, expect, it, vi } from "vitest";

import {
  createDefaultCiDiffDeps,
  resolveNodeCliInvocation,
  resolveNpmCliPath,
  runCiDiff,
  runCommandChunks,
  runSelectedChecks,
  type CiDiffDeps,
  type CommandRunner,
} from "../runCiDiff.js";

function createRunCommand(impl: CommandRunner = () => 0) {
  return vi.fn(impl);
}

function createDeps(overrides: Partial<CiDiffDeps> = {}): CiDiffDeps {
  return {
    repoRoot: process.cwd(),
    runGit: () => "",
    fileExists: () => true,
    listProjectFiles: () => [],
    readFile: () => null,
    runCommand: createRunCommand(),
    log: vi.fn(),
    ...overrides,
  };
}

describe("runCommandChunks", () => {
  it("returns 0 for an empty file list", () => {
    const runCommand = createRunCommand();
    expect(runCommandChunks(runCommand, "npx", ["eslint"], [])).toBe(0);
    expect(runCommand).not.toHaveBeenCalled();
  });

  it("stops on the first failed chunk", () => {
    const runCommand = createRunCommand(() => 1);
    expect(runCommandChunks(runCommand, "npx", ["eslint"], ["a.ts", "b.ts"])).toBe(1);
    expect(runCommand).toHaveBeenCalledTimes(1);
  });

  it("splits long file lists into chunks", () => {
    const runCommand = createRunCommand();
    const files = Array.from({ length: 41 }, (_, index) => `f${index}.ts`);
    expect(runCommandChunks(runCommand, "npx", ["eslint"], files)).toBe(0);
    expect(runCommand).toHaveBeenCalledTimes(2);
  });
});

describe("runSelectedChecks", () => {
  it("skips empty steps and runs build when requested", () => {
    const runCommand = createRunCommand();
    const log = vi.fn();

    expect(
      runSelectedChecks(
        {
          mode: "diff",
          prettierFiles: [],
          eslintFiles: [],
          testFiles: [],
          runBuild: true,
          fullCiWarning: null,
        },
        { runCommand, log },
      ),
    ).toBe(0);
    expect(runCommand).toHaveBeenCalledWith("npm", ["run", "build"]);
  });

  it("returns the first failing command status", () => {
    const runCommand = createRunCommand(() => 2);
    expect(
      runSelectedChecks(
        {
          mode: "diff",
          prettierFiles: ["a.ts"],
          eslintFiles: ["a.ts"],
          testFiles: ["a.test.ts"],
          runBuild: true,
          fullCiWarning: null,
        },
        { runCommand, log: vi.fn() },
      ),
    ).toBe(2);
    expect(runCommand).toHaveBeenCalledTimes(1);
  });

  it("runs format, lint and tests, then skips build", () => {
    const runCommand = createRunCommand();
    expect(
      runSelectedChecks(
        {
          mode: "diff",
          prettierFiles: ["a.md"],
          eslintFiles: ["a.ts"],
          testFiles: ["a.test.ts"],
          runBuild: false,
          fullCiWarning: null,
        },
        { runCommand, log: vi.fn() },
      ),
    ).toBe(0);
    expect(runCommand.mock.calls.map((call) => call[1]?.[0])).toEqual([
      "prettier",
      "eslint",
      "vitest",
    ]);
  });

  it("returns lint and test failures", () => {
    const lintFail = createRunCommand((_command, args) => (args[0] === "eslint" ? 3 : 0));
    expect(
      runSelectedChecks(
        {
          mode: "diff",
          prettierFiles: ["a.ts"],
          eslintFiles: ["a.ts"],
          testFiles: ["a.test.ts"],
          runBuild: true,
          fullCiWarning: null,
        },
        { runCommand: lintFail, log: vi.fn() },
      ),
    ).toBe(3);

    const testFail = createRunCommand((_command, args) => (args[0] === "vitest" ? 4 : 0));
    expect(
      runSelectedChecks(
        {
          mode: "diff",
          prettierFiles: [],
          eslintFiles: [],
          testFiles: ["a.test.ts"],
          runBuild: true,
          fullCiWarning: null,
        },
        { runCommand: testFail, log: vi.fn() },
      ),
    ).toBe(4);
  });
});

describe("runCiDiff", () => {
  it("exits 0 when there are no changes", () => {
    const deps = createDeps();
    expect(runCiDiff(deps)).toBe(0);
    expect(deps.runCommand).not.toHaveBeenCalled();
  });

  it("stays incremental when a hub or config file changed", () => {
    const runCommand = createRunCommand();
    const log = vi.fn();
    const files: Record<string, string> = {
      "src/createApp.ts": "export {};\n",
      "src/__tests__/createApp.test.ts": 'import { createApp } from "../createApp.js";\n',
      "package.json": "{}\n",
      "vitest.config.ts": "export default {};\n",
      "src/scripts/ci-diff/__tests__/runCiDiff.test.ts": "export {};\n",
    };
    const deps = createDeps({
      runGit: (args) =>
        args[0] === "diff" ? "src/createApp.ts\npackage.json\nvitest.config.ts\n" : "",
      listProjectFiles: () => Object.keys(files).filter((filePath) => filePath.endsWith(".ts")),
      readFile: (filePath) => files[filePath] ?? null,
      fileExists: (filePath) => filePath in files,
      runCommand,
      log,
    });

    expect(runCiDiff(deps)).toBe(0);
    expect(runCommand).not.toHaveBeenCalledWith("npm", ["run", "ci"]);
    expect(log.mock.calls.some((call) => String(call[0]).includes("stays incremental"))).toBe(true);
    const vitestCall = runCommand.mock.calls.find((call) => call[1]?.[0] === "vitest");
    expect(vitestCall?.[1]).toEqual(
      expect.arrayContaining([
        "src/__tests__/createApp.test.ts",
        "src/scripts/ci-diff/__tests__/runCiDiff.test.ts",
      ]),
    );
  });

  it("runs a narrow pipeline for a leaf source change", () => {
    const runCommand = createRunCommand();
    const files: Record<string, string> = {
      "src/modules/sku-slices/utils/isClientSlicePageNotFound.ts":
        "export const isClientSlicePageNotFound = true;\n",
      "src/modules/sku-slices/utils/__tests__/isClientSlicePageNotFound.test.ts":
        'import { isClientSlicePageNotFound } from "../isClientSlicePageNotFound.js";\n',
      "src/modules/sku-slices/router.ts":
        'import { isClientSlicePageNotFound } from "./utils/isClientSlicePageNotFound.js";\n',
      "src/registerRoutes.ts": 'import skuSlicesRoute from "./modules/sku-slices/router.js";\n',
      "src/modules/sku-slices/__tests__/router.integration.test.ts":
        'import app from "../../../test/utils/testApp.js";\n',
      "src/test/utils/testApp.ts": 'import { createApp } from "../../createApp.js";\n',
      "src/createApp.ts": 'import { registerRoutes } from "./registerRoutes.js";\n',
    };

    const deps = createDeps({
      runGit: (args) =>
        args[0] === "diff" ? "src/modules/sku-slices/utils/isClientSlicePageNotFound.ts\n" : "",
      listProjectFiles: () => Object.keys(files),
      readFile: (filePath) => files[filePath] ?? null,
      fileExists: (filePath) => filePath in files,
      runCommand,
    });

    expect(runCiDiff(deps)).toBe(0);
    expect(
      runCommand.mock.calls.some((call) => call[0] === "npx" && call[1]?.[0] === "prettier"),
    ).toBe(true);
    expect(
      runCommand.mock.calls.some(
        (call) => call[0] === "npm" && call[1]?.[0] === "run" && call[1]?.[1] === "build",
      ),
    ).toBe(true);
    expect(runCommand.mock.calls.some((call) => call[1]?.includes("src/modules/auth"))).toBe(false);
    const vitestCall = runCommand.mock.calls.find((call) => call[1]?.[0] === "vitest");
    expect(vitestCall?.[1]).toEqual(
      expect.arrayContaining([
        "vitest",
        "run",
        "src/modules/sku-slices/utils/__tests__/isClientSlicePageNotFound.test.ts",
        "src/modules/sku-slices/__tests__/router.integration.test.ts",
      ]),
    );
  });
});

describe("resolveNpmCliPath", () => {
  it("prefers npm_execpath and falls back to the node install layout", () => {
    const execPath = join("node-root", "node.exe");
    const npmExecPath = join("npm-root", "npm-cli.js");
    expect(resolveNpmCliPath(execPath, npmExecPath)).toBe(npmExecPath);
    expect(resolveNpmCliPath(execPath, "")).toBe(
      join("node-root", "node_modules", "npm", "bin", "npm-cli.js"),
    );
  });
});

describe("resolveNodeCliInvocation", () => {
  it("runs npm and npx through node instead of shell shims", () => {
    const execPath = join("node-root", "node.exe");
    const npmExecPath = join("node-root", "node_modules", "npm", "bin", "npm-cli.js");

    expect(
      resolveNodeCliInvocation("npx", ["prettier", "--check", "README.md"], {
        execPath,
        npmExecPath,
      }),
    ).toEqual({
      command: execPath,
      args: [join(dirname(npmExecPath), "npx-cli.js"), "prettier", "--check", "README.md"],
    });
    expect(
      resolveNodeCliInvocation("npm", ["run", "build"], {
        execPath,
        npmExecPath,
      }),
    ).toEqual({
      command: execPath,
      args: [npmExecPath, "run", "build"],
    });
    expect(resolveNodeCliInvocation("git", ["status"])).toEqual({
      command: "git",
      args: ["status"],
    });
  });
});

describe("createDefaultCiDiffDeps", () => {
  it("creates working filesystem helpers for the repo root", () => {
    const deps = createDefaultCiDiffDeps(process.cwd());
    expect(deps.fileExists("package.json")).toBe(true);
    expect(deps.listProjectFiles()).toContain("src/index.ts");
    expect(deps.readFile("package.json")).toContain("btw-wh-server");
  });
});
