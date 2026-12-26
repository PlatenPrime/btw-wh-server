import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../../events/utils/createEventUtil.js", () => ({
  createEventUtil: vi.fn(),
}));
vi.mock("../../../../sku-slices/utils/runSkuSliceFillHolesAndInvalidFlagSync.js", () => ({
  runSkuSliceFillHolesAndInvalidFlagSync: vi.fn(),
}));

import { createEventUtil } from "../../../../events/utils/createEventUtil.js";
import { runSkuSliceFillHolesAndInvalidFlagSync } from "../../../../sku-slices/utils/runSkuSliceFillHolesAndInvalidFlagSync.js";
import { runSkuSlicesFillHolesRun } from "../runTier1ApiTaskKinds.js";

describe("runSkuSlicesFillHolesRun", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(runSkuSliceFillHolesAndInvalidFlagSync).mockResolvedValue({
      apply: true,
      dateFrom: "2026-09-01",
      dateTo: "2026-09-03",
      konkName: "air",
      konkCount: 1,
      scannedProducts: 2,
      fixedDays: 4,
      fixedMonths: 1,
      invalidUpdated: 8,
      invalidKonkCount: 1,
    });
  });

  it("runs fill+invalid sync with parsed params", async () => {
    const onProgress = vi.fn();
    const result = await runSkuSlicesFillHolesRun(
      {
        dateFrom: "2026-09-01",
        dateTo: "2026-09-03",
        konkName: "Air",
      },
      { onProgress, userId: "u1" },
    );

    expect(result.ok).toBe(true);
    expect(runSkuSliceFillHolesAndInvalidFlagSync).toHaveBeenCalledWith(
      expect.objectContaining({
        dateFrom: new Date("2026-09-01T00:00:00.000Z"),
        dateTo: new Date("2026-09-03T00:00:00.000Z"),
        konkName: "air",
        onProgress,
      }),
    );
    expect(createEventUtil).toHaveBeenCalledOnce();
  });

  it("skips event when userId is missing", async () => {
    const result = await runSkuSlicesFillHolesRun(
      { dateFrom: "2026-09-01", dateTo: "2026-09-03" },
      {},
    );
    expect(result.ok).toBe(true);
    expect(createEventUtil).not.toHaveBeenCalled();
  });

  it("throws when aborted", async () => {
    await expect(
      runSkuSlicesFillHolesRun(
        { dateFrom: "2026-09-01", dateTo: "2026-09-03" },
        { signal: AbortSignal.abort() },
      ),
    ).rejects.toThrow(/aborted/i);
    expect(runSkuSliceFillHolesAndInvalidFlagSync).not.toHaveBeenCalled();
  });

  it("fails on invalid params", async () => {
    const result = await runSkuSlicesFillHolesRun({ dateFrom: "bad" }, {});
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("Invalid params");
    }
  });
});
