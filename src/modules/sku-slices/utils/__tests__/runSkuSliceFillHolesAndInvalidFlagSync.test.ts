import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../fillSkuSliceMonthsHolesUtil.js", () => ({
  fillSkuSliceMonthsHolesUtil: vi.fn(),
}));
vi.mock("../../../skus/utils/runSkuInvalidFlagSync.js", () => ({
  runSkuInvalidFlagSync: vi.fn(),
}));

import { runSkuInvalidFlagSync } from "../../../skus/utils/runSkuInvalidFlagSync.js";
import { fillSkuSliceMonthsHolesUtil } from "../fillSkuSliceMonthsHolesUtil.js";
import { runSkuSliceFillHolesAndInvalidFlagSync } from "../runSkuSliceFillHolesAndInvalidFlagSync.js";

describe("runSkuSliceFillHolesAndInvalidFlagSync", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(fillSkuSliceMonthsHolesUtil).mockResolvedValue({
      apply: true,
      dateFrom: "2026-09-01",
      dateTo: "2026-09-30",
      konkCount: 1,
      scannedProducts: 4,
      fixedDays: 2,
      fixedMonths: 1,
    });
    vi.mocked(runSkuInvalidFlagSync).mockResolvedValue({ updated: 9, konkCount: 1 });
  });

  it("fills with apply then syncs invalid flags", async () => {
    const referenceDate = new Date("2026-10-01T00:00:00.000Z");
    const result = await runSkuSliceFillHolesAndInvalidFlagSync({
      dateFrom: new Date("2026-09-01T00:00:00.000Z"),
      dateTo: new Date("2026-09-30T00:00:00.000Z"),
      konkName: "air",
      referenceDate,
    });

    expect(fillSkuSliceMonthsHolesUtil).toHaveBeenCalledWith(
      expect.objectContaining({ apply: true, konkName: "air" }),
    );
    expect(runSkuInvalidFlagSync).toHaveBeenCalledWith(referenceDate);
    expect(result.fixedDays).toBe(2);
    expect(result.invalidUpdated).toBe(9);
  });

  it("throws when aborted before fill", async () => {
    const signal = AbortSignal.abort();
    await expect(runSkuSliceFillHolesAndInvalidFlagSync({ signal })).rejects.toThrow(/aborted/i);
    expect(fillSkuSliceMonthsHolesUtil).not.toHaveBeenCalled();
  });
});
