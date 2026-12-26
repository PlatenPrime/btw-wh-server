import { describe, expect, it } from "vitest";

import { buildImportCandidates, resolveImportPath } from "../resolveImportPath.js";

describe("buildImportCandidates", () => {
  it("keeps an existing TypeScript path as a candidate", () => {
    expect(buildImportCandidates("src/index.ts")).toContain("src/index.ts");
  });

  it("maps .js specifier to TypeScript sources", () => {
    expect(buildImportCandidates("src/utils/asyncHandler.js")).toEqual(
      expect.arrayContaining([
        "src/utils/asyncHandler.js",
        "src/utils/asyncHandler.ts",
        "src/utils/asyncHandler.tsx",
      ]),
    );
  });

  it("adds index candidates when specifier has no extension", () => {
    expect(buildImportCandidates("src/middleware")).toEqual(
      expect.arrayContaining(["src/middleware", "src/middleware.ts", "src/middleware/index.ts"]),
    );
  });
});

describe("resolveImportPath", () => {
  const files = new Set([
    "src/modules/sku-slices/utils/isClientSlicePageNotFound.ts",
    "src/middleware/index.ts",
    "chrome-extensions/btw-client-scrape/parseAirListing.js",
  ]);
  const fileExists = (filePath: string) => files.has(filePath);

  it("ignores package specifiers", () => {
    expect(resolveImportPath("src/index.ts", "express", fileExists)).toBeNull();
  });

  it("resolves NodeNext .js import to .ts file", () => {
    expect(
      resolveImportPath(
        "src/modules/sku-slices/controllers/put-air-client-sku-slice/utils/putAirClientSkuSliceUtil.ts",
        "../../../utils/isClientSlicePageNotFound.js",
        fileExists,
      ),
    ).toBe("src/modules/sku-slices/utils/isClientSlicePageNotFound.ts");
  });

  it("resolves directory import to index.ts", () => {
    expect(resolveImportPath("src/modules/arts/router.ts", "../../middleware", fileExists)).toBe(
      "src/middleware/index.ts",
    );
  });

  it("resolves chrome-extension relative js imports", () => {
    expect(
      resolveImportPath(
        "chrome-extensions/btw-client-scrape/contentAir.js",
        "./parseAirListing.js",
        fileExists,
      ),
    ).toBe("chrome-extensions/btw-client-scrape/parseAirListing.js");
  });

  it("returns null when the target is missing or escapes the repo", () => {
    expect(resolveImportPath("src/index.ts", "./missing.js", fileExists)).toBeNull();
    expect(resolveImportPath("src/index.ts", "../../outside.js", fileExists)).toBeNull();
  });
});
