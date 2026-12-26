import { describe, expect, it } from "vitest";

import { collectAffectedFiles, getAffectedModuleNames } from "../collectAffectedFiles.js";

describe("collectAffectedFiles", () => {
  it("walks reverse imports and stops at hubs", () => {
    const importedBy = new Map<string, Set<string>>([
      [
        "src/modules/sku-slices/utils/isClientSlicePageNotFound.ts",
        new Set(["src/modules/sku-slices/controllers/put.ts"]),
      ],
      ["src/modules/sku-slices/controllers/put.ts", new Set(["src/modules/sku-slices/router.ts"])],
      ["src/modules/sku-slices/router.ts", new Set(["src/registerRoutes.ts"])],
      [
        "src/registerRoutes.ts",
        new Set(["src/createApp.ts", "src/__tests__/registerRoutes.test.ts"]),
      ],
      ["src/createApp.ts", new Set(["src/test/utils/testApp.ts"])],
      [
        "src/test/utils/testApp.ts",
        new Set(["src/modules/auth/__tests__/router.integration.test.ts"]),
      ],
    ]);

    expect(
      collectAffectedFiles(
        ["src/modules/sku-slices/utils/isClientSlicePageNotFound.ts"],
        importedBy,
      ),
    ).toEqual([
      "src/modules/sku-slices/controllers/put.ts",
      "src/modules/sku-slices/router.ts",
      "src/modules/sku-slices/utils/isClientSlicePageNotFound.ts",
    ]);
  });

  it("includes the changed file even when it has no importers", () => {
    expect(collectAffectedFiles(["docs/api/sku-slices.md"], new Map())).toEqual([
      "docs/api/sku-slices.md",
    ]);
  });

  it("does not loop on cyclic imports", () => {
    const importedBy = new Map<string, Set<string>>([
      ["src/a.ts", new Set(["src/b.ts"])],
      ["src/b.ts", new Set(["src/a.ts"])],
    ]);

    expect(collectAffectedFiles(["src/a.ts"], importedBy)).toEqual(["src/a.ts", "src/b.ts"]);
  });
});

describe("getAffectedModuleNames", () => {
  it("extracts unique module names", () => {
    expect(
      getAffectedModuleNames([
        "src/modules/sku-slices/router.ts",
        "src/modules/arts/models/Art.ts",
        "src/utils/asyncHandler.ts",
        "src/modules/sku-slices/utils/x.ts",
      ]),
    ).toEqual(["arts", "sku-slices"]);
  });
});
