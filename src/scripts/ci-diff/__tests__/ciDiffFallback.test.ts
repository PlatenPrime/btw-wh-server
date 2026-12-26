import { describe, expect, it } from "vitest";

import {
  getCiDiffFullCiWarning,
  getCiDiffSensitiveFiles,
  isCiDiffHubFile,
} from "../ciDiffFallback.js";

describe("isCiDiffHubFile", () => {
  it("detects app and test hubs", () => {
    expect(isCiDiffHubFile("src/registerRoutes.ts")).toBe(true);
    expect(isCiDiffHubFile(".\\src\\test\\setup.ts")).toBe(true);
    expect(isCiDiffHubFile("src/modules/sku-slices/router.ts")).toBe(false);
  });
});

describe("getCiDiffSensitiveFiles", () => {
  it("returns only global and hub files from the change set", () => {
    expect(
      getCiDiffSensitiveFiles([
        "src/modules/sku-slices/utils/isClientSlicePageNotFound.ts",
        "package.json",
        "src/createApp.ts",
      ]),
    ).toEqual(["package.json", "src/createApp.ts"]);
  });
});

describe("getCiDiffFullCiWarning", () => {
  it("returns null when no sensitive files changed", () => {
    expect(getCiDiffFullCiWarning(["src/modules/arts/router.ts"])).toBeNull();
  });

  it("warns without requesting a full suite fallback", () => {
    expect(getCiDiffFullCiWarning(["vitest.config.ts", "README.md"])).toBe(
      "changed global/hub files: vitest.config.ts. ci:diff stays incremental; run full npm run ci before merge",
    );
  });
});
