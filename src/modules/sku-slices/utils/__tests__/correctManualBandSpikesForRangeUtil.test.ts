import { beforeEach, describe, expect, it, vi } from "vitest";
import { SkuSliceMonth } from "../../models/SkuSliceMonth.js";
import { getDayPoint } from "../skuSliceMonthStore.js";
import { seedSkuSliceMonthDay } from "../seedSkuSliceMonthDay.js";
import { correctManualBandSpikesForRangeUtil } from "../correctManualBandSpikesForRangeUtil.js";

vi.mock("../../../sku-reporting/utils/materializeSkuSliceSalesUtil.js", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../../sku-reporting/utils/materializeSkuSliceSalesUtil.js")
    >();
  return {
    ...actual,
    materializeSkuSliceSalesDateRange: vi.fn(async () => undefined),
  };
});

import { materializeSkuSliceSalesDateRange } from "../../../sku-reporting/utils/materializeSkuSliceSalesUtil.js";

const D0 = new Date("2026-09-13T00:00:00.000Z");
const D1 = new Date("2026-09-14T00:00:00.000Z");
const D2 = new Date("2026-09-15T00:00:00.000Z");
const D3 = new Date("2026-09-16T00:00:00.000Z");

async function seedKonk(
  konkName: string,
  rows: Array<{
    date: Date;
    data: Record<string, { stock: number; price: number }>;
  }>,
): Promise<void> {
  for (const row of rows) {
    await seedSkuSliceMonthDay(konkName, row.date, row.data);
  }
}

describe("correctManualBandSpikesForRangeUtil", () => {
  beforeEach(async () => {
    await SkuSliceMonth.deleteMany({});
    vi.mocked(materializeSkuSliceSalesDateRange).mockClear();
  });

  it("patches only sandwich product among two for air band", async () => {
    await seedKonk("air", [
      { date: D0, data: { "air-spike": { stock: 5, price: 10 } } },
      { date: D1, data: { "air-spike": { stock: 9937, price: 10 } } },
      { date: D2, data: { "air-spike": { stock: 9937, price: 10 } } },
      { date: D3, data: { "air-spike": { stock: 59, price: 10 } } },
    ]);
    await seedKonk("air", [
      { date: D0, data: { "air-calm": { stock: 10, price: 10 } } },
      { date: D1, data: { "air-calm": { stock: 12, price: 10 } } },
      { date: D2, data: { "air-calm": { stock: 11, price: 10 } } },
      { date: D3, data: { "air-calm": { stock: 10, price: 10 } } },
    ]);

    const result = await correctManualBandSpikesForRangeUtil({
      konkName: "air",
      stockMin: 9000,
      stockMax: 11000,
      dateFrom: D1,
      dateTo: D2,
      apply: true,
    });

    expect(result.band).toEqual({ min: 9000, max: 11000 });
    expect(result.konkName).toBe("air");
    expect(result.patched.filter((p) => p.productId === "air-spike")).toEqual([
      { productId: "air-spike", date: "2026-09-14", from: 9937, to: 59 },
      { productId: "air-spike", date: "2026-09-15", from: 9937, to: 59 },
    ]);
    expect(result.patched.filter((p) => p.productId === "air-calm")).toEqual([]);
    expect(await getDayPoint("air", "air-spike", D1)).toEqual({ stock: 59, price: 10 });
  });

  it("works for svbum with million band", async () => {
    await seedKonk("svbum", [
      { date: D0, data: { "sv-1": { stock: 100, price: 10 } } },
      { date: D1, data: { "sv-1": { stock: 1_500_000, price: 10 } } },
      { date: D2, data: { "sv-1": { stock: 80, price: 10 } } },
    ]);

    const result = await correctManualBandSpikesForRangeUtil({
      konkName: "svbum",
      stockMin: 900_000,
      stockMax: 9_999_999,
      dateFrom: D1,
      dateTo: D1,
      apply: true,
      productIds: ["sv-1"],
    });

    expect(result.patched).toEqual([
      { productId: "sv-1", date: "2026-09-14", from: 1_500_000, to: 80 },
    ]);
    expect(await getDayPoint("svbum", "sv-1", D1)).toEqual({ stock: 80, price: 10 });
  });

  it("preview does not write", async () => {
    await seedKonk("balun", [
      { date: D0, data: { "balun-1": { stock: 5, price: 10 } } },
      { date: D1, data: { "balun-1": { stock: 9937, price: 10 } } },
      { date: D2, data: { "balun-1": { stock: 8, price: 10 } } },
    ]);

    const result = await correctManualBandSpikesForRangeUtil({
      konkName: "balun",
      stockMin: 9000,
      stockMax: 11000,
      dateFrom: D1,
      dateTo: D1,
      apply: false,
      productIds: ["balun-1"],
    });

    expect(result.patched).toEqual([
      { productId: "balun-1", date: "2026-09-14", from: 9937, to: 8 },
    ]);
    expect(result.apply).toBe(false);
    expect(await getDayPoint("balun", "balun-1", D1)).toEqual({ stock: 9937, price: 10 });
    expect(materializeSkuSliceSalesDateRange).not.toHaveBeenCalled();
  });

  it("applies with one rematerialize for multiple patched products and reports progress", async () => {
    await seedKonk("air", [
      { date: D0, data: { a: { stock: 5, price: 10 }, b: { stock: 5, price: 10 } } },
      { date: D1, data: { a: { stock: 9937, price: 10 }, b: { stock: 9940, price: 10 } } },
      { date: D2, data: { a: { stock: 59, price: 10 }, b: { stock: 40, price: 10 } } },
    ]);

    const progress: Array<[number, number, string | undefined]> = [];
    const result = await correctManualBandSpikesForRangeUtil({
      konkName: "air",
      stockMin: 9000,
      stockMax: 11000,
      dateFrom: D1,
      dateTo: D1,
      apply: true,
      productIds: ["a", "b"],
      onProgress: (done, total, message) => {
        progress.push([done, total, message]);
      },
    });

    expect(result.patched).toHaveLength(2);
    expect(await getDayPoint("air", "a", D1)).toEqual({ stock: 59, price: 10 });
    expect(await getDayPoint("air", "b", D1)).toEqual({ stock: 40, price: 10 });

    expect(materializeSkuSliceSalesDateRange).toHaveBeenCalledTimes(1);
    expect(materializeSkuSliceSalesDateRange).toHaveBeenCalledWith(
      expect.objectContaining({
        konkName: "air",
        fromDate: D1,
        toDate: D2,
        apply: true,
      }),
    );

    expect(progress).toEqual([
      [1, 2, "a"],
      [2, 2, "b"],
      [2, 2, "Rematerializing sales"],
    ]);
  });

  it("throws AbortError when signal aborted mid-apply before rematerialize", async () => {
    await seedKonk("air", [
      { date: D0, data: { a: { stock: 5, price: 10 }, b: { stock: 5, price: 10 } } },
      { date: D1, data: { a: { stock: 9937, price: 10 }, b: { stock: 9940, price: 10 } } },
      { date: D2, data: { a: { stock: 8, price: 10 }, b: { stock: 40, price: 10 } } },
    ]);

    const controller = new AbortController();

    await expect(
      correctManualBandSpikesForRangeUtil({
        konkName: "air",
        stockMin: 9000,
        stockMax: 11000,
        dateFrom: D1,
        dateTo: D1,
        apply: true,
        productIds: ["a", "b"],
        signal: controller.signal,
        onProgress: (done) => {
          if (done === 1) controller.abort();
        },
      }),
    ).rejects.toMatchObject({ name: "AbortError" });

    expect(materializeSkuSliceSalesDateRange).not.toHaveBeenCalled();
  });

  it("rejects apply for inactive competitor without writing", async () => {
    await seedKonk("balun", [
      { date: D0, data: { "balun-1": { stock: 5, price: 10 } } },
      { date: D1, data: { "balun-1": { stock: 9937, price: 10 } } },
      { date: D2, data: { "balun-1": { stock: 8, price: 10 } } },
    ]);

    await expect(
      correctManualBandSpikesForRangeUtil({
        konkName: "balun",
        stockMin: 9000,
        stockMax: 11000,
        dateFrom: D1,
        dateTo: D1,
        apply: true,
        productIds: ["balun-1"],
      }),
    ).rejects.toMatchObject({ code: "INACTIVE_COMPETITOR" });

    expect(await getDayPoint("balun", "balun-1", D1)).toEqual({ stock: 9937, price: 10 });
    expect(materializeSkuSliceSalesDateRange).not.toHaveBeenCalled();
  });
});
