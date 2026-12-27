import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../../events/utils/createEventUtil.js", () => ({
  createEventUtil: vi.fn(),
}));
vi.mock("../../../../skugrs/utils/fillSkugrSkusFromBrowserUtil.js", () => ({
  fillSkugrSkusFromBrowserUtil: vi.fn(),
}));

import { fillSkugrSkusFromBrowserUtil } from "../../../../skugrs/utils/fillSkugrSkusFromBrowserUtil.js";
import { InactiveCompetitorError } from "../../../../slices/utils/inactiveCompetitorError.js";
import { ServerSkugrFillDisabledError } from "../../../../skugrs/utils/serverSkugrFillDisabledError.js";
import { runSkugrsFillSkus } from "../runTier1ApiTaskKinds.js";

const SKUGR_ID = "507f1f77bcf86cd799439011";

describe("runSkugrsFillSkus", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fails on invalid params", async () => {
    const result = await runSkugrsFillSkus({});
    expect(result).toEqual({ ok: false, error: "Invalid params for skugrs.fill-skus" });
  });

  it("fails when util rejects inactive competitor", async () => {
    vi.mocked(fillSkugrSkusFromBrowserUtil).mockRejectedValue(new InactiveCompetitorError("balun"));
    const result = await runSkugrsFillSkus({ skugrId: SKUGR_ID });
    expect(result).toEqual({ ok: false, error: "Competitor is inactive: balun" });
  });

  it("fails when server fill is disabled for air idle", async () => {
    vi.mocked(fillSkugrSkusFromBrowserUtil).mockRejectedValue(
      new ServerSkugrFillDisabledError("air"),
    );
    const result = await runSkugrsFillSkus({ skugrId: SKUGR_ID });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("air");
    }
  });

  it("fails when skugr is missing", async () => {
    vi.mocked(fillSkugrSkusFromBrowserUtil).mockResolvedValue(null);
    const result = await runSkugrsFillSkus({ skugrId: SKUGR_ID });
    expect(result).toEqual({ ok: false, error: "Skugr not found" });
  });
});
