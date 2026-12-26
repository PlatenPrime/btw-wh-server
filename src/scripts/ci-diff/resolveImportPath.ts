import { posix } from "node:path";

import { normalizeRepoPath } from "./normalizeRepoPath.js";

const SOURCE_EXTENSIONS = [".ts", ".tsx", ".js", ".jsx", ".mts", ".cts", ".mjs", ".cjs"] as const;

function stripKnownExtension(filePath: string): string | null {
  for (const extension of SOURCE_EXTENSIONS) {
    if (filePath.endsWith(extension)) {
      return filePath.slice(0, -extension.length);
    }
  }

  return null;
}

export function buildImportCandidates(resolvedPath: string): string[] {
  const normalized = normalizeRepoPath(resolvedPath);
  const candidates = [normalized];
  const withoutExtension = stripKnownExtension(normalized);

  if (withoutExtension) {
    for (const extension of SOURCE_EXTENSIONS) {
      candidates.push(`${withoutExtension}${extension}`);
    }
  } else {
    for (const extension of SOURCE_EXTENSIONS) {
      candidates.push(`${normalized}${extension}`);
      candidates.push(`${normalized}/index${extension}`);
    }
  }

  return [...new Set(candidates)];
}

export function resolveImportPath(
  fromFile: string,
  specifier: string,
  fileExists: (filePath: string) => boolean,
): string | null {
  if (!specifier.startsWith(".")) {
    return null;
  }

  const fromDir = posix.dirname(normalizeRepoPath(fromFile));
  const resolved = normalizeRepoPath(posix.normalize(posix.join(fromDir, specifier)));

  if (resolved.startsWith("../") || resolved === "..") {
    return null;
  }

  for (const candidate of buildImportCandidates(resolved)) {
    if (fileExists(candidate)) {
      return candidate;
    }
  }

  return null;
}
