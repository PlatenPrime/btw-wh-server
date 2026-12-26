import { isCiDiffHubFile } from "./ciDiffFallback.js";
import { normalizeRepoPath, uniqueSortedPaths } from "./normalizeRepoPath.js";

export function collectAffectedFiles(
  changedFiles: string[],
  importedBy: Map<string, Set<string>>,
): string[] {
  const affected = new Set<string>();
  const queue = uniqueSortedPaths(changedFiles);

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current || affected.has(current)) {
      continue;
    }

    affected.add(current);

    for (const importer of importedBy.get(current) ?? []) {
      const normalizedImporter = normalizeRepoPath(importer);
      if (isCiDiffHubFile(normalizedImporter) || affected.has(normalizedImporter)) {
        continue;
      }
      queue.push(normalizedImporter);
    }
  }

  return uniqueSortedPaths(affected);
}

export function getAffectedModuleNames(filePaths: string[]): string[] {
  const moduleNames = new Set<string>();

  for (const filePath of filePaths) {
    const match = /^src\/modules\/([^/]+)\//.exec(normalizeRepoPath(filePath));
    if (match?.[1]) {
      moduleNames.add(match[1]);
    }
  }

  return [...moduleNames].sort();
}
