import { normalizeRepoPath } from "./normalizeRepoPath.js";

export const CI_DIFF_SENSITIVE_FILES = [
  "package.json",
  "package-lock.json",
  "tsconfig.json",
  "eslint.config.js",
  "vitest.config.ts",
  ".prettierrc.json",
  ".prettierignore",
  "src/index.ts",
  "src/createApp.ts",
  "src/registerRoutes.ts",
  "src/startServer.ts",
  "src/cron/startCronOperations.ts",
  "src/test/setup.ts",
  "src/test/setup-env.ts",
  "src/test/registerModels.ts",
  "src/test/utils/testApp.ts",
  "src/test/globalTeardown.ts",
  "src/test/connectTestMongo.ts",
] as const;

export const CI_DIFF_HUB_FILES = [
  "src/index.ts",
  "src/createApp.ts",
  "src/registerRoutes.ts",
  "src/startServer.ts",
  "src/cron/startCronOperations.ts",
  "src/test/setup.ts",
  "src/test/setup-env.ts",
  "src/test/registerModels.ts",
  "src/test/utils/testApp.ts",
  "src/test/globalTeardown.ts",
  "src/test/connectTestMongo.ts",
] as const;

const SENSITIVE_FILE_SET = new Set<string>(CI_DIFF_SENSITIVE_FILES);
const HUB_FILE_SET = new Set<string>(CI_DIFF_HUB_FILES);

export function isCiDiffHubFile(filePath: string): boolean {
  return HUB_FILE_SET.has(normalizeRepoPath(filePath));
}

export function getCiDiffSensitiveFiles(changedFiles: string[]): string[] {
  return changedFiles.map(normalizeRepoPath).filter((filePath) => SENSITIVE_FILE_SET.has(filePath));
}

export function getCiDiffFullCiWarning(changedFiles: string[]): string | null {
  const sensitiveFiles = getCiDiffSensitiveFiles(changedFiles);
  if (sensitiveFiles.length === 0) {
    return null;
  }

  return `changed global/hub files: ${sensitiveFiles.join(", ")}. ci:diff stays incremental; run full npm run ci before merge`;
}
