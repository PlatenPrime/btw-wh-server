import { posix } from "node:path";

import { getAffectedModuleNames } from "./collectAffectedFiles.js";
import { normalizeRepoPath, uniqueSortedPaths } from "./normalizeRepoPath.js";

const TEST_FILE_RE = /\.(test|spec)\.(ts|js|mts|cts|mjs|cjs)$/;

export function isTestFile(filePath: string): boolean {
  return TEST_FILE_RE.test(normalizeRepoPath(filePath));
}

function getSourceBaseName(filePath: string): string {
  const normalized = normalizeRepoPath(filePath);
  const baseName = posix.basename(normalized);
  return baseName.replace(/\.(ts|tsx|js|jsx|mts|cts|mjs|cjs)$/, "");
}

export function findColocatedTests(sourceFile: string, projectFiles: string[]): string[] {
  const normalized = normalizeRepoPath(sourceFile);
  if (isTestFile(normalized)) {
    return [];
  }

  const sourceDir = posix.dirname(normalized);
  const baseName = getSourceBaseName(normalized);
  const testsDir = `${sourceDir}/__tests__/`;

  return projectFiles.filter((filePath) => {
    const candidate = normalizeRepoPath(filePath);
    if (!isTestFile(candidate)) {
      return false;
    }

    const candidateDir = posix.dirname(candidate);
    const candidateBase = posix.basename(candidate);
    const isSameDirTest =
      candidateDir === sourceDir &&
      (candidateBase.startsWith(`${baseName}.test.`) ||
        candidateBase.startsWith(`${baseName}.spec.`));
    const isNestedTest =
      candidate.startsWith(testsDir) &&
      (candidateBase.startsWith(`${baseName}.test.`) ||
        candidateBase.startsWith(`${baseName}.spec.`) ||
        candidateBase.startsWith(`${baseName}.`));

    return isSameDirTest || isNestedTest;
  });
}

function isModuleIntegrationTest(filePath: string, moduleName: string): boolean {
  const normalized = normalizeRepoPath(filePath);
  return (
    normalized.startsWith(`src/modules/${moduleName}/`) &&
    isTestFile(normalized) &&
    /integration/i.test(posix.basename(normalized))
  );
}

function isModuleTest(filePath: string, moduleName: string): boolean {
  const normalized = normalizeRepoPath(filePath);
  return normalized.startsWith(`src/modules/${moduleName}/`) && isTestFile(normalized);
}

function isCronTest(filePath: string, affectedFiles: string[]): boolean {
  const normalized = normalizeRepoPath(filePath);
  if (!isTestFile(normalized)) {
    return false;
  }

  const moduleCronAffected = affectedFiles.some((affected) =>
    /^src\/modules\/[^/]+\/cron\//.test(normalizeRepoPath(affected)),
  );
  if (moduleCronAffected) {
    const moduleNames = getAffectedModuleNames(
      affectedFiles.filter((affected) => /\/cron\//.test(normalizeRepoPath(affected))),
    );
    if (
      moduleNames.some((moduleName) => normalized.startsWith(`src/modules/${moduleName}/cron/`))
    ) {
      return true;
    }
  }

  const rootCronAffected = affectedFiles.some((affected) =>
    normalizeRepoPath(affected).startsWith("src/cron/"),
  );
  return rootCronAffected && normalized.startsWith("src/cron/");
}

function isModelFile(filePath: string): boolean {
  return /\/models\/[^/]+\.(ts|js)$/.test(normalizeRepoPath(filePath));
}

function isCiDiffToolingTest(filePath: string): boolean {
  const normalized = normalizeRepoPath(filePath);
  return normalized.startsWith("src/scripts/ci-diff/") && isTestFile(normalized);
}

function isTestInfraTest(filePath: string): boolean {
  const normalized = normalizeRepoPath(filePath);
  return normalized.startsWith("src/test/") && isTestFile(normalized);
}

export function selectSensitiveFileTests(changedFiles: string[], projectFiles: string[]): string[] {
  const selected = new Set<string>();
  const changed = uniqueSortedPaths(changedFiles);

  if (changed.includes("vitest.config.ts")) {
    for (const filePath of projectFiles) {
      if (isCiDiffToolingTest(filePath) || isTestInfraTest(filePath)) {
        selected.add(filePath);
      }
    }
  }

  if (
    changed.some((filePath) =>
      ["src/test/setup.ts", "src/test/setup-env.ts", "src/test/registerModels.ts"].includes(
        filePath,
      ),
    )
  ) {
    for (const filePath of projectFiles) {
      if (isTestInfraTest(filePath)) {
        selected.add(filePath);
      }
    }
  }

  return uniqueSortedPaths(selected);
}

export function selectCiDiffTests(options: {
  changedFiles: string[];
  affectedFiles: string[];
  projectFiles: string[];
}): string[] {
  const changedFiles = uniqueSortedPaths(options.changedFiles);
  const affectedFiles = uniqueSortedPaths(options.affectedFiles);
  const projectFiles = uniqueSortedPaths(options.projectFiles);
  const selected = new Set<string>();

  for (const filePath of [...changedFiles, ...affectedFiles]) {
    if (isTestFile(filePath) && projectFiles.includes(filePath)) {
      selected.add(filePath);
    }

    for (const colocated of findColocatedTests(filePath, projectFiles)) {
      selected.add(colocated);
    }
  }

  for (const moduleName of getAffectedModuleNames(affectedFiles)) {
    for (const filePath of projectFiles) {
      if (isModuleIntegrationTest(filePath, moduleName)) {
        selected.add(filePath);
      }
    }
  }

  const modelModules = getAffectedModuleNames(affectedFiles.filter(isModelFile));
  for (const moduleName of modelModules) {
    for (const filePath of projectFiles) {
      if (isModuleTest(filePath, moduleName)) {
        selected.add(filePath);
      }
    }
  }

  for (const filePath of projectFiles) {
    if (isCronTest(filePath, affectedFiles)) {
      selected.add(filePath);
    }
  }

  for (const filePath of selectSensitiveFileTests(changedFiles, projectFiles)) {
    selected.add(filePath);
  }

  return uniqueSortedPaths(selected);
}
