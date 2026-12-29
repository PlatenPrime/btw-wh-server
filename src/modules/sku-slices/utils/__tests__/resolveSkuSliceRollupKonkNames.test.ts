import { describe, expect, it } from "vitest";
import { getNightSkuSliceKonkNames } from "../../../slices/config/scrapeCompetitors.js";
import { resolveSkuSliceRollupKonkNames } from "../resolveSkuSliceRollupKonkNames.js";

describe("resolveSkuSliceRollupKonkNames", () => {
  it("returns the explicit night scrape list", async () => {
    await expect(resolveSkuSliceRollupKonkNames()).resolves.toEqual(getNightSkuSliceKonkNames());
  });
});
