import { getCiDiffFullCiWarning } from "./ciDiffFallback.js";
import { normalizeRepoPath, uniqueSortedPaths } from "./normalizeRepoPath.js";
import { selectCiDiffTests } from "./selectCiDiffTests.js";

const LINTABLE_FILE_RE = /\.(ts|tsx|js|jsx|mts|cts|mjs|cjs)$/;
const SRC_BUILD_FILE_RE = /^src\/.+\.(ts|tsx|js|jsx|mts|cts)$/;
const PRETTIER_CHECKABLE_FILE_RE =
  /\.(js|jsx|ts|tsx|mjs|cjs|mts|cts|json|jsonc|md|markdown|yml|yaml|css|scss|less|graphql|gql)$/i;

export type CiDiffChecks =
  | { mode: "empty" }
  | {
      mode: "diff";
      prettierFiles: string[];
      eslintFiles: string[];
      testFiles: string[];
      runBuild: boolean;
      fullCiWarning: string | null;
    };

export function isPrettierIgnored(filePath: string): boolean {
  const normalized = normalizeRepoPath(filePath);
  return (
    normalized === "package-lock.json" ||
    normalized.endsWith(".html") ||
    normalized.startsWith("node_modules/") ||
    normalized.startsWith("dist/") ||
    normalized.startsWith("coverage/")
  );
}

export function isPrettierCheckable(filePath: string): boolean {
  const normalized = normalizeRepoPath(filePath);
  return !isPrettierIgnored(normalized) && PRETTIER_CHECKABLE_FILE_RE.test(normalized);
}

export function isLintableFile(filePath: string): boolean {
  const normalized = normalizeRepoPath(filePath);
  return (
    LINTABLE_FILE_RE.test(normalized) &&
    !normalized.startsWith("dist/") &&
    !normalized.startsWith("coverage/") &&
    !normalized.startsWith("node_modules/")
  );
}

export function shouldRunCiDiffBuild(changedFiles: string[]): boolean {
  return changedFiles.some(
    (filePath) => filePath === "tsconfig.json" || SRC_BUILD_FILE_RE.test(filePath),
  );
}

export function selectCiDiffChecks(options: {
  changedFiles: string[];
  affectedFiles: string[];
  projectFiles: string[];
  fileExists: (filePath: string) => boolean;
}): CiDiffChecks {
  const changedFiles = uniqueSortedPaths(options.changedFiles);
  if (changedFiles.length === 0) {
    return { mode: "empty" };
  }

  const existingChanged = changedFiles.filter((filePath) => options.fileExists(filePath));
  const existingAffected = uniqueSortedPaths(options.affectedFiles).filter((filePath) =>
    options.fileExists(filePath),
  );

  return {
    mode: "diff",
    prettierFiles: existingChanged.filter((filePath) => isPrettierCheckable(filePath)),
    eslintFiles: uniqueSortedPaths(
      [...existingChanged, ...existingAffected].filter((filePath) => isLintableFile(filePath)),
    ),
    testFiles: selectCiDiffTests({
      changedFiles,
      affectedFiles: options.affectedFiles,
      projectFiles: options.projectFiles,
    }),
    runBuild: shouldRunCiDiffBuild(changedFiles),
    fullCiWarning: getCiDiffFullCiWarning(changedFiles),
  };
}
