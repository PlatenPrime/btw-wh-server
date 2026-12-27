import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../../events/utils/createEventUtil.js", () => ({
  createEventUtil: vi.fn(),
}));
vi.mock(
  "../../../../sku-slices/controllers/patch-sku-slice-by-date/utils/patchSkuSliceByDateUtil.js",
  () => ({
    patchSkuSliceByDateUtil: vi.fn(),
  }),
);
vi.mock(
  "../../../../sku-slices/controllers/patch-sku-slice-by-date/utils/patchSkuSliceByDateRangeUtil.js",
  () => ({
    patchSkuSliceByDateRangeUtil: vi.fn(),
  }),
);
vi.mock(
  "../../../../sku-slices/controllers/patch-sku-slice-by-date/utils/patchSkuSliceByDatePeriodsUtil.js",
  () => ({
    patchSkuSliceByDatePeriodsUtil: vi.fn(),
  }),
);

import { createEventUtil } from "../../../../events/utils/createEventUtil.js";
import { patchSkuSliceByDatePeriodsUtil } from "../../../../sku-slices/controllers/patch-sku-slice-by-date/utils/patchSkuSliceByDatePeriodsUtil.js";
import { patchSkuSliceByDateRangeUtil } from "../../../../sku-slices/controllers/patch-sku-slice-by-date/utils/patchSkuSliceByDateRangeUtil.js";
import { patchSkuSliceByDateUtil } from "../../../../sku-slices/controllers/patch-sku-slice-by-date/utils/patchSkuSliceByDateUtil.js";
import { ApiTaskAbortedError } from "../../apiTaskRunTypes.js";
import { InactiveCompetitorError } from "../../../../slices/utils/inactiveCompetitorError.js";
import { runSkuSlicesPatchByDate } from "../runTier1ApiTaskKinds.js";

const SKU_ID = "507f1f77bcf86cd799439011";

describe("runSkuSlicesPatchByDate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("runs day util and writes event", async () => {
    const onProgress = vi.fn();
    vi.mocked(patchSkuSliceByDateUtil).mockResolvedValue({
      productId: "p1",
      date: new Date("2026-09-20T00:00:00.000Z"),
      stock: 3,
      price: 110,
      previous: null,
      created: true,
    });

    const result = await runSkuSlicesPatchByDate(
      { skuId: SKU_ID, date: "2026-09-20", stock: 3, price: 110 },
      { onProgress, userId: "u1" },
    );

    expect(result.ok).toBe(true);
    expect(patchSkuSliceByDateUtil).toHaveBeenCalledWith(
      expect.objectContaining({ skuId: SKU_ID, stock: 3, price: 110 }),
      expect.objectContaining({ onProgress }),
    );
    expect(patchSkuSliceByDateRangeUtil).not.toHaveBeenCalled();
    expect(createEventUtil).toHaveBeenCalledOnce();
  });

  it("runs range util", async () => {
    vi.mocked(patchSkuSliceByDateRangeUtil).mockResolvedValue({
      productId: "p1",
      stock: 3,
      price: 110,
      dateFrom: new Date("2026-09-20T00:00:00.000Z"),
      dateTo: new Date("2026-09-21T00:00:00.000Z"),
      updatedCount: 2,
      days: [],
    });

    const result = await runSkuSlicesPatchByDate(
      {
        skuId: SKU_ID,
        dateFrom: "2026-09-20",
        dateTo: "2026-09-21",
        stock: 3,
        price: 110,
      },
      { userId: "u1" },
    );

    expect(result.ok).toBe(true);
    expect(patchSkuSliceByDateRangeUtil).toHaveBeenCalledOnce();
    expect(patchSkuSliceByDateUtil).not.toHaveBeenCalled();
  });

  it("runs periods util", async () => {
    vi.mocked(patchSkuSliceByDatePeriodsUtil).mockResolvedValue({
      productId: "p1",
      stock: 3,
      price: 110,
      periods: [],
      updatedCount: 3,
      days: [],
    });

    const result = await runSkuSlicesPatchByDate(
      {
        skuId: SKU_ID,
        periods: [
          { dateFrom: "2026-09-20", dateTo: "2026-09-21" },
          { dateFrom: "2026-09-25", dateTo: "2026-09-25" },
        ],
        stock: 3,
        price: 110,
      },
      {},
    );

    expect(result.ok).toBe(true);
    expect(patchSkuSliceByDatePeriodsUtil).toHaveBeenCalledOnce();
  });

  it("accepts Date params reloaded from Mongo", async () => {
    vi.mocked(patchSkuSliceByDateUtil).mockResolvedValue({
      productId: "p1",
      date: new Date("2026-09-20T00:00:00.000Z"),
      stock: 3,
      price: 110,
      previous: null,
      created: true,
    });

    const result = await runSkuSlicesPatchByDate(
      {
        skuId: SKU_ID,
        date: new Date("2026-09-20T00:00:00.000Z"),
        stock: 3,
        price: 110,
      },
      {},
    );

    expect(result.ok).toBe(true);
    expect(patchSkuSliceByDateUtil).toHaveBeenCalledOnce();
  });

  it("fails on invalid params", async () => {
    const result = await runSkuSlicesPatchByDate({ skuId: "bad" }, {});
    expect(result.ok).toBe(false);
  });

  it("fails when sku missing", async () => {
    vi.mocked(patchSkuSliceByDateUtil).mockResolvedValue(null);
    const result = await runSkuSlicesPatchByDate(
      { skuId: SKU_ID, date: "2026-09-20", stock: 3, price: 110 },
      {},
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe("Sku not found or sku has no productId");
    }
  });

  it("fails when util rejects inactive competitor", async () => {
    vi.mocked(patchSkuSliceByDateUtil).mockRejectedValue(new InactiveCompetitorError("balun"));
    const result = await runSkuSlicesPatchByDate(
      { skuId: SKU_ID, date: "2026-09-20", stock: 3, price: 110 },
      {},
    );
    expect(result).toEqual({ ok: false, error: "Competitor is inactive: balun" });
  });

  it("propagates abort before util", async () => {
    const signal = AbortSignal.abort();
    await expect(
      runSkuSlicesPatchByDate(
        { skuId: SKU_ID, date: "2026-09-20", stock: 3, price: 110 },
        { signal },
      ),
    ).rejects.toBeInstanceOf(ApiTaskAbortedError);
    expect(patchSkuSliceByDateUtil).not.toHaveBeenCalled();
  });
});
