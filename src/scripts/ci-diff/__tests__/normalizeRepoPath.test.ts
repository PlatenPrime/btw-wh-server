import { describe, expect, it } from "vitest";

import { normalizeRepoPath, uniqueSortedPaths } from "../normalizeRepoPath.js";

describe("normalizeRepoPath", () => {
  it("converts backslashes and strips ./ prefix", () => {
    expect(normalizeRepoPath(".\\src\\index.ts")).toBe("src/index.ts");
    expect(normalizeRepoPath("./src/index.ts")).toBe("src/index.ts");
  });

  it("strips trailing slashes", () => {
    expect(normalizeRepoPath("src/modules/")).toBe("src/modules");
  });
});

describe("uniqueSortedPaths", () => {
  it("deduplicates, normalizes and sorts", () => {
    expect(uniqueSortedPaths(["b.ts", "a.ts", ".\\b.ts", ""])).toEqual(["a.ts", "b.ts"]);
  });
});
