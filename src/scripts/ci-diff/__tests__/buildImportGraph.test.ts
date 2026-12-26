import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import {
  buildImportGraph,
  isGraphSourceFile,
  listGraphSourceFiles,
  readRepoFile,
} from "../buildImportGraph.js";

describe("isGraphSourceFile", () => {
  it("accepts ts/js sources and rejects markdown", () => {
    expect(isGraphSourceFile("src/index.ts")).toBe(true);
    expect(isGraphSourceFile("chrome-extensions/app.js")).toBe(true);
    expect(isGraphSourceFile("docs/api/arts.md")).toBe(false);
  });
});

describe("buildImportGraph", () => {
  it("builds reverse edges and keeps deleted files as nodes", () => {
    const files = {
      "src/a.ts": 'import { b } from "./b.js";\n',
      "src/b.ts": 'import { gone } from "./gone.js";\n',
    };

    const graph = buildImportGraph({
      files: Object.keys(files),
      extraNodes: ["src/gone.ts"],
      readFile: (filePath) => files[filePath as keyof typeof files] ?? null,
    });

    expect([...(graph.imports.get("src/a.ts") ?? [])]).toEqual(["src/b.ts"]);
    expect([...(graph.importedBy.get("src/b.ts") ?? [])]).toEqual(["src/a.ts"]);
    expect([...(graph.importedBy.get("src/gone.ts") ?? [])]).toEqual(["src/b.ts"]);
  });
});

describe("listGraphSourceFiles and readRepoFile", () => {
  it("lists src and chrome-extensions sources from disk", () => {
    const repoRoot = mkdtempSync(join(tmpdir(), "ci-diff-graph-"));
    mkdirSync(join(repoRoot, "src", "nested"), { recursive: true });
    mkdirSync(join(repoRoot, "chrome-extensions", "ext"), { recursive: true });
    mkdirSync(join(repoRoot, "src", "node_modules"), { recursive: true });
    writeFileSync(join(repoRoot, "src", "nested", "a.ts"), "export const a = 1;\n");
    writeFileSync(join(repoRoot, "chrome-extensions", "ext", "b.js"), "export const b = 1;\n");
    writeFileSync(join(repoRoot, "src", "node_modules", "skip.ts"), "export const skip = 1;\n");
    writeFileSync(join(repoRoot, "src", "readme.md"), "nope\n");

    expect(listGraphSourceFiles(repoRoot)).toEqual([
      "chrome-extensions/ext/b.js",
      "src/nested/a.ts",
    ]);
    expect(readRepoFile(repoRoot, "src/nested/a.ts")).toContain("export const a");
    expect(readRepoFile(repoRoot, "src/missing.ts")).toBeNull();
  });

  it("returns an empty list when graph roots are missing", () => {
    const repoRoot = mkdtempSync(join(tmpdir(), "ci-diff-empty-"));
    expect(listGraphSourceFiles(repoRoot)).toEqual([]);
  });
});
