import { describe, expect, it } from "vitest";

import { collectChangedFiles, parseGitNameOnly, runGit } from "../collectChangedFiles.js";

describe("parseGitNameOnly", () => {
  it("splits lines, trims and normalizes paths", () => {
    expect(parseGitNameOnly("src\\a.ts\r\n\nsrc/b.ts\n")).toEqual(["src/a.ts", "src/b.ts"]);
  });

  it("returns empty list for blank output", () => {
    expect(parseGitNameOnly("\n")).toEqual([]);
  });
});

describe("collectChangedFiles", () => {
  it("merges tracked diff vs HEAD and untracked files", () => {
    const files = collectChangedFiles((args) => {
      if (args[0] === "diff") {
        return "src/a.ts\nsrc/deleted.ts\n";
      }
      if (args[0] === "ls-files") {
        return "src/new.ts\nsrc/a.ts\n";
      }
      throw new Error(`unexpected git args: ${args.join(" ")}`);
    });

    expect(files).toEqual(["src/a.ts", "src/deleted.ts", "src/new.ts"]);
  });

  it("returns empty list when git reports no changes", () => {
    expect(collectChangedFiles(() => "")).toEqual([]);
  });
});

describe("runGit", () => {
  it("reads the current branch name", () => {
    expect(runGit(["rev-parse", "--abbrev-ref", "HEAD"]).trim().length).toBeGreaterThan(0);
  });

  it("throws when git exits with an error", () => {
    expect(() => runGit(["rev-parse", "--verify", "definitely-missing-ref"])).toThrow();
  });
});
