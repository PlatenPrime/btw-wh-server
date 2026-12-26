import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { extractImports } from "./extractImports.js";
import { normalizeRepoPath, uniqueSortedPaths } from "./normalizeRepoPath.js";
import { resolveImportPath } from "./resolveImportPath.js";

export type ImportGraph = {
  files: Set<string>;
  imports: Map<string, Set<string>>;
  importedBy: Map<string, Set<string>>;
};

const GRAPH_ROOTS = ["src", "chrome-extensions"] as const;
const SOURCE_FILE_RE = /\.(ts|tsx|js|jsx|mts|cts|mjs|cjs)$/;
const SKIP_DIR_NAMES = new Set(["node_modules", "dist", "coverage", ".git"]);

export function isGraphSourceFile(filePath: string): boolean {
  return SOURCE_FILE_RE.test(normalizeRepoPath(filePath));
}

export function listGraphSourceFiles(repoRoot: string): string[] {
  const files: string[] = [];

  const walk = (relativeDir: string): void => {
    const absoluteDir = join(repoRoot, relativeDir);
    let entries;
    try {
      entries = readdirSync(absoluteDir, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      const relativePath = normalizeRepoPath(`${relativeDir}/${entry.name}`);
      if (entry.isDirectory()) {
        if (!SKIP_DIR_NAMES.has(entry.name)) {
          walk(relativePath);
        }
        continue;
      }

      if (entry.isFile() && isGraphSourceFile(relativePath)) {
        files.push(relativePath);
      }
    }
  };

  for (const root of GRAPH_ROOTS) {
    const absoluteRoot = join(repoRoot, root);
    try {
      if (statSync(absoluteRoot).isDirectory()) {
        walk(root);
      }
    } catch {
      // Missing optional roots such as chrome-extensions are ignored.
    }
  }

  return uniqueSortedPaths(files);
}

function addEdge(graph: ImportGraph, fromFile: string, toFile: string): void {
  if (!graph.imports.has(fromFile)) {
    graph.imports.set(fromFile, new Set());
  }
  if (!graph.importedBy.has(toFile)) {
    graph.importedBy.set(toFile, new Set());
  }

  graph.imports.get(fromFile)?.add(toFile);
  graph.importedBy.get(toFile)?.add(fromFile);
}

export function buildImportGraph(options: {
  files: string[];
  extraNodes?: string[];
  readFile: (filePath: string) => string | null;
}): ImportGraph {
  const files = uniqueSortedPaths([...options.files, ...(options.extraNodes ?? [])]);
  const fileSet = new Set(files);
  const graph: ImportGraph = {
    files: fileSet,
    imports: new Map(),
    importedBy: new Map(),
  };

  for (const filePath of files) {
    graph.imports.set(filePath, new Set());
    graph.importedBy.set(filePath, new Set());
  }

  for (const filePath of files) {
    const sourceText = options.readFile(filePath);
    if (sourceText === null) {
      continue;
    }

    for (const specifier of extractImports(sourceText, filePath)) {
      const resolved = resolveImportPath(filePath, specifier, (candidate) =>
        fileSet.has(candidate),
      );
      if (resolved) {
        addEdge(graph, filePath, resolved);
      }
    }
  }

  return graph;
}

export function readRepoFile(repoRoot: string, filePath: string): string | null {
  try {
    return readFileSync(join(repoRoot, filePath), "utf8");
  } catch {
    return null;
  }
}
