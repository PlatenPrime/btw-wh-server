import { describe, expect, it } from "vitest";

import {
  findColocatedTests,
  isTestFile,
  selectCiDiffTests,
  selectSensitiveFileTests,
} from "../selectCiDiffTests.js";

const projectFiles = [
  "src/modules/sku-slices/utils/isClientSlicePageNotFound.ts",
  "src/modules/sku-slices/utils/__tests__/isClientSlicePageNotFound.test.ts",
  "src/modules/sku-slices/__tests__/router.integration.test.ts",
  "src/modules/sku-slices/__tests__/airClientIngest.integration.test.ts",
  "src/modules/sku-slices/cron/startSkuSlicesCron.ts",
  "src/modules/sku-slices/cron/__tests__/startSkuSlicesCron.test.ts",
  "src/modules/sku-slices/models/SkuSlice.ts",
  "src/modules/sku-slices/models/__tests__/SkuSlice.model.test.ts",
  "src/modules/auth/__tests__/router.integration.test.ts",
  "src/cron/startCollectionsBackupCron.ts",
  "src/cron/__tests__/startCollectionsBackupCron.test.ts",
  "chrome-extensions/btw-client-scrape/parseAirListing.js",
  "chrome-extensions/btw-client-scrape/parseAirListing.test.ts",
  "src/scripts/ci-diff/__tests__/runCiDiff.test.ts",
  "src/test/__tests__/connectTestMongo.test.ts",
];

describe("isTestFile", () => {
  it("detects test and spec files", () => {
    expect(isTestFile("src/a.test.ts")).toBe(true);
    expect(isTestFile("src/a.spec.js")).toBe(true);
    expect(isTestFile("src/a.ts")).toBe(false);
  });
});

describe("findColocatedTests", () => {
  it("finds nested and sibling tests", () => {
    expect(
      findColocatedTests("src/modules/sku-slices/utils/isClientSlicePageNotFound.ts", projectFiles),
    ).toEqual(["src/modules/sku-slices/utils/__tests__/isClientSlicePageNotFound.test.ts"]);
    expect(
      findColocatedTests("chrome-extensions/btw-client-scrape/parseAirListing.js", projectFiles),
    ).toEqual(["chrome-extensions/btw-client-scrape/parseAirListing.test.ts"]);
  });

  it("returns empty list for test files", () => {
    expect(
      findColocatedTests(
        "src/modules/sku-slices/utils/__tests__/isClientSlicePageNotFound.test.ts",
        projectFiles,
      ),
    ).toEqual([]);
  });
});

describe("selectCiDiffTests", () => {
  it("selects colocated, affected, module integration and cron tests", () => {
    expect(
      selectCiDiffTests({
        changedFiles: ["src/modules/sku-slices/utils/isClientSlicePageNotFound.ts"],
        affectedFiles: [
          "src/modules/sku-slices/utils/isClientSlicePageNotFound.ts",
          "src/modules/sku-slices/utils/__tests__/isClientSlicePageNotFound.test.ts",
          "src/modules/sku-slices/cron/startSkuSlicesCron.ts",
        ],
        projectFiles,
      }),
    ).toEqual([
      "src/modules/sku-slices/__tests__/airClientIngest.integration.test.ts",
      "src/modules/sku-slices/__tests__/router.integration.test.ts",
      "src/modules/sku-slices/cron/__tests__/startSkuSlicesCron.test.ts",
      "src/modules/sku-slices/utils/__tests__/isClientSlicePageNotFound.test.ts",
    ]);
  });

  it("adds all module tests when a model file is affected", () => {
    const selected = selectCiDiffTests({
      changedFiles: ["src/modules/sku-slices/models/SkuSlice.ts"],
      affectedFiles: ["src/modules/sku-slices/models/SkuSlice.ts"],
      projectFiles,
    });

    expect(selected).toEqual(
      expect.arrayContaining([
        "src/modules/sku-slices/models/__tests__/SkuSlice.model.test.ts",
        "src/modules/sku-slices/__tests__/router.integration.test.ts",
        "src/modules/sku-slices/cron/__tests__/startSkuSlicesCron.test.ts",
      ]),
    );
    expect(selected).not.toContain("src/modules/auth/__tests__/router.integration.test.ts");
  });

  it("adds root cron tests when src/cron is affected", () => {
    expect(
      selectCiDiffTests({
        changedFiles: ["src/cron/startCollectionsBackupCron.ts"],
        affectedFiles: ["src/cron/startCollectionsBackupCron.ts"],
        projectFiles,
      }),
    ).toContain("src/cron/__tests__/startCollectionsBackupCron.test.ts");
  });
});

describe("selectSensitiveFileTests", () => {
  it("adds ci-diff and test-infra tests for vitest config changes", () => {
    expect(selectSensitiveFileTests(["vitest.config.ts"], projectFiles)).toEqual([
      "src/scripts/ci-diff/__tests__/runCiDiff.test.ts",
      "src/test/__tests__/connectTestMongo.test.ts",
    ]);
  });

  it("adds test-infra tests when setup files change", () => {
    expect(selectSensitiveFileTests(["src/test/setup.ts"], projectFiles)).toEqual([
      "src/test/__tests__/connectTestMongo.test.ts",
    ]);
  });

  it("returns empty list for unrelated files", () => {
    expect(selectSensitiveFileTests(["package.json"], projectFiles)).toEqual([]);
  });
});
