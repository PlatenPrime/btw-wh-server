export function normalizeRepoPath(filePath: string): string {
  return filePath.replaceAll("\\", "/").replace(/^\.\//, "").replace(/\/+$/, "");
}

export function uniqueSortedPaths(paths: Iterable<string>): string[] {
  return [...new Set([...paths].map(normalizeRepoPath).filter(Boolean))].sort();
}
