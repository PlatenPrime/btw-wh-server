import { describe, expect, it } from "vitest";

import {
  isLintableFile,
  isPrettierCheckable,
  isPrettierIgnored,
  selectCiDiffChecks,
  shouldRunCiDiffBuild,
} from "../selectCiDiffChecks.js";

describe("isPrettierIgnored", () => {
  it("matches prettierignore rules used by the repo", () => {
    expect(isPrettierIgnored("package-lock.json")).toBe(true);
    expect(isPrettierIgnored("src/view.html")).toBe(true);
    expect(isPrettierIgnored("dist/index.js")).toBe(true);
    expect(isPrettierIgnored("coverage/index.html")).toBe(true);
    expect(isPrettierIgnored("node_modules/pkg/index.js")).toBe(true);
    expect(isPrettierIgnored("src/index.ts")).toBe(false);
  });
});

describe("isPrettierCheckable", () => {
  it("keeps files prettier --check . would inspect and skips unknown parsers", () => {
    expect(isPrettierCheckable("src/index.ts")).toBe(true);
    expect(isPrettierCheckable("README.md")).toBe(true);
    expect(isPrettierCheckable("package.json")).toBe(true);
    expect(isPrettierCheckable(".cursor/rules/project.mdc")).toBe(false);
    expect(isPrettierCheckable(".gitignore")).toBe(false);
    expect(isPrettierCheckable("package-lock.json")).toBe(false);
  });
});

describe("isLintableFile", () => {
  it("accepts ts/js and rejects markdown", () => {
    expect(isLintableFile("src/index.ts")).toBe(true);
    expect(isLintableFile("chrome-extensions/app.js")).toBe(true);
    expect(isLintableFile("docs/api/arts.md")).toBe(false);
    expect(isLintableFile("coverage/lcov.js")).toBe(false);
    expect(isLintableFile("dist/index.js")).toBe(false);
    expect(isLintableFile("node_modules/pkg/index.js")).toBe(false);
  });
});

describe("shouldRunCiDiffBuild", () => {
  it("runs tsc for src or tsconfig changes", () => {
    expect(shouldRunCiDiffBuild(["src/index.ts"])).toBe(true);
    expect(shouldRunCiDiffBuild(["tsconfig.json"])).toBe(true);
    expect(shouldRunCiDiffBuild(["docs/api/arts.md"])).toBe(false);
  });
});

describe("selectCiDiffChecks", () => {
  const existing = new Set([
    "docs/api/sku-slices.md",
    "src/modules/sku-slices/utils/isClientSlicePageNotFound.ts",
    "src/modules/sku-slices/utils/__tests__/isClientSlicePageNotFound.test.ts",
    "src/modules/sku-slices/__tests__/router.integration.test.ts",
  ]);

  it("returns empty mode when nothing changed", () => {
    expect(
      selectCiDiffChecks({
        changedFiles: [],
        affectedFiles: [],
        projectFiles: [],
        fileExists: () => false,
      }),
    ).toEqual({ mode: "empty" });
  });

  it("stays incremental for hub or config changes and only warns", () => {
    const checks = selectCiDiffChecks({
      changedFiles: ["src/registerRoutes.ts", "package.json", "vitest.config.ts"],
      affectedFiles: ["src/registerRoutes.ts", "src/__tests__/registerRoutes.test.ts"],
      projectFiles: [
        "src/registerRoutes.ts",
        "src/__tests__/registerRoutes.test.ts",
        "src/scripts/ci-diff/__tests__/runCiDiff.test.ts",
        "src/test/__tests__/connectTestMongo.test.ts",
        "src/modules/auth/__tests__/router.integration.test.ts",
      ],
      fileExists: () => true,
    });

    expect(checks.mode).toBe("diff");
    if (checks.mode !== "diff") {
      return;
    }

    expect(checks.fullCiWarning).toContain("package.json");
    expect(checks.fullCiWarning).toContain("vitest.config.ts");
    expect(checks.fullCiWarning).toContain("src/registerRoutes.ts");
    expect(checks.testFiles).toEqual(
      expect.arrayContaining([
        "src/__tests__/registerRoutes.test.ts",
        "src/scripts/ci-diff/__tests__/runCiDiff.test.ts",
        "src/test/__tests__/connectTestMongo.test.ts",
      ]),
    );
    expect(checks.testFiles).not.toContain("src/modules/auth/__tests__/router.integration.test.ts");
  });

  it("selects prettier-only checks for docs", () => {
    expect(
      selectCiDiffChecks({
        changedFiles: ["docs/api/sku-slices.md"],
        affectedFiles: ["docs/api/sku-slices.md"],
        projectFiles: [],
        fileExists: (filePath) => existing.has(filePath),
      }),
    ).toEqual({
      mode: "diff",
      prettierFiles: ["docs/api/sku-slices.md"],
      eslintFiles: [],
      testFiles: [],
      runBuild: false,
      fullCiWarning: null,
    });
  });

  it("does not pass cursor mdc rules to prettier", () => {
    const checks = selectCiDiffChecks({
      changedFiles: [".cursor/rules/project.mdc", "README.md"],
      affectedFiles: [".cursor/rules/project.mdc", "README.md"],
      projectFiles: [],
      fileExists: () => true,
    });

    expect(checks.mode).toBe("diff");
    if (checks.mode !== "diff") {
      return;
    }

    expect(checks.prettierFiles).toEqual(["README.md"]);
  });

  it("selects lint, tests and build for src changes", () => {
    const checks = selectCiDiffChecks({
      changedFiles: ["src/modules/sku-slices/utils/isClientSlicePageNotFound.ts"],
      affectedFiles: [
        "src/modules/sku-slices/utils/isClientSlicePageNotFound.ts",
        "src/modules/sku-slices/utils/__tests__/isClientSlicePageNotFound.test.ts",
      ],
      projectFiles: [...existing],
      fileExists: (filePath) => existing.has(filePath),
    });

    expect(checks.mode).toBe("diff");
    if (checks.mode !== "diff") {
      return;
    }

    expect(checks.prettierFiles).toEqual([
      "src/modules/sku-slices/utils/isClientSlicePageNotFound.ts",
    ]);
    expect(checks.eslintFiles).toEqual([
      "src/modules/sku-slices/utils/__tests__/isClientSlicePageNotFound.test.ts",
      "src/modules/sku-slices/utils/isClientSlicePageNotFound.ts",
    ]);
    expect(checks.testFiles).toContain(
      "src/modules/sku-slices/utils/__tests__/isClientSlicePageNotFound.test.ts",
    );
    expect(checks.testFiles).toContain(
      "src/modules/sku-slices/__tests__/router.integration.test.ts",
    );
    expect(checks.runBuild).toBe(true);
    expect(checks.fullCiWarning).toBeNull();
  });

  it("skips deleted files for prettier and lint", () => {
    const checks = selectCiDiffChecks({
      changedFiles: ["src/modules/sku-slices/utils/gone.ts"],
      affectedFiles: ["src/modules/sku-slices/utils/gone.ts"],
      projectFiles: [],
      fileExists: () => false,
    });

    expect(checks).toEqual({
      mode: "diff",
      prettierFiles: [],
      eslintFiles: [],
      testFiles: [],
      runBuild: true,
      fullCiWarning: null,
    });
  });
});
