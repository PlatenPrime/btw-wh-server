import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../sku-reporting/utils/materializeSkuSliceSalesUtil.js", () => ({
  materializeSkuSliceSalesDateRange: vi.fn().mockResolvedValue({
    konkName: "air",
    daysTouched: [],
    keysUpdated: 0,
    rollupDocs: 0,
    apply: true,
  }),
}));

import "../../../../test/setup.js";
import { materializeSkuSliceSalesDateRange } from "../../../sku-reporting/utils/materializeSkuSliceSalesUtil.js";
import { SkuSliceMonth } from "../../models/SkuSliceMonth.js";
import { getDayPoint } from "../skuSliceMonthStore.js";
import { fillSkuSliceMonthsHolesUtil } from "../fillSkuSliceMonthsHolesUtil.js";

async function seedMonth(
  konkName: string,
  productId: string,
  month: string,
  days: Record<string, { stock: number; price: number }>,
): Promise<void> {
  await SkuSliceMonth.create({
    konkName,
    productId,
    month: new Date(`${month}T00:00:00.000Z`),
    days,
  });
}

describe("fillSkuSliceMonthsHolesUtil", () => {
  beforeEach(async () => {
    await SkuSliceMonth.deleteMany({});
    vi.mocked(materializeSkuSliceSalesDateRange).mockClear();
  });

  it("fills a bounded hole and rematerializes rollup on apply", async () => {
    await seedMonth("air", "air-1", "2026-09-01", {
      "2026-09-02": { stock: 10, price: 5 },
      "2026-09-04": { stock: 8, price: 5 },
    });

    const onBatch = vi.fn();
    const result = await fillSkuSliceMonthsHolesUtil({
      apply: true,
      konkName: "air",
      onBatch,
    });

    expect(result.fixedDays).toBe(1);
    expect(result.fixedMonths).toBe(1);
    expect(await getDayPoint("air", "air-1", new Date("2026-09-03T00:00:00.000Z"))).toEqual({
      stock: 10,
      price: 5,
    });
    expect(onBatch).toHaveBeenCalledWith(
      expect.objectContaining({
        batchIndex: 1,
        batchFixedDays: 1,
        totalFixedDays: 1,
      }),
    );
    expect(materializeSkuSliceSalesDateRange).toHaveBeenCalledWith(
      expect.objectContaining({
        konkName: "air",
        fromDate: new Date("2026-09-03T00:00:00.000Z"),
        toDate: new Date("2026-09-04T00:00:00.000Z"),
        apply: true,
      }),
    );
  });

  it("dry-run counts holes and does not write or rematerialize", async () => {
    await seedMonth("air", "air-1", "2026-09-01", {
      "2026-09-02": { stock: 10, price: 5 },
      "2026-09-03": { stock: -1, price: -1 },
      "2026-09-04": { stock: 8, price: 5 },
    });

    const result = await fillSkuSliceMonthsHolesUtil({ apply: false, konkName: "air" });
    expect(result.fixedDays).toBe(1);
    expect(await getDayPoint("air", "air-1", new Date("2026-09-03T00:00:00.000Z"))).toEqual({
      stock: -1,
      price: -1,
    });
    expect(materializeSkuSliceSalesDateRange).not.toHaveBeenCalled();
  });

  it("creates a missing month doc when the hole spans months", async () => {
    await seedMonth("air", "air-1", "2026-09-01", {
      "2026-09-30": { stock: 4, price: 2 },
    });
    await seedMonth("air", "air-1", "2026-11-01", {
      "2026-11-01": { stock: 3, price: 2 },
    });

    const result = await fillSkuSliceMonthsHolesUtil({ apply: true, konkName: "air" });
    expect(result.fixedDays).toBe(31);
    expect(await getDayPoint("air", "air-1", new Date("2026-10-15T00:00:00.000Z"))).toEqual({
      stock: 4,
      price: 2,
    });
  });

  it("clips writes to the date window", async () => {
    await seedMonth("air", "air-1", "2026-09-01", {
      "2026-09-08": { stock: 11, price: 3 },
      "2026-09-12": { stock: 12, price: 3 },
    });

    const result = await fillSkuSliceMonthsHolesUtil({
      apply: true,
      konkName: "air",
      dateFrom: new Date("2026-09-10T00:00:00.000Z"),
      dateTo: new Date("2026-09-10T00:00:00.000Z"),
    });

    expect(result.fixedDays).toBe(1);
    expect(await getDayPoint("air", "air-1", new Date("2026-09-09T00:00:00.000Z"))).toBeNull();
    expect(await getDayPoint("air", "air-1", new Date("2026-09-10T00:00:00.000Z"))).toEqual({
      stock: 11,
      price: 3,
    });
  });

  it("reports progress per batch", async () => {
    await seedMonth("air", "air-1", "2026-09-01", {
      "2026-09-02": { stock: 1, price: 1 },
      "2026-09-04": { stock: 1, price: 1 },
    });
    await seedMonth("air", "air-2", "2026-09-01", {
      "2026-09-02": { stock: 2, price: 2 },
      "2026-09-04": { stock: 2, price: 2 },
    });

    const onProgress = vi.fn();
    await fillSkuSliceMonthsHolesUtil({
      apply: false,
      konkName: "air",
      batchSize: 1,
      onProgress,
    });
    expect(onProgress).toHaveBeenCalledTimes(2);
    expect(onProgress.mock.calls[1]![0]).toBe(2);
    expect(onProgress.mock.calls[1]![1]).toBe(2);
  });

  it("throws when only one side of the date window is set", async () => {
    await expect(
      fillSkuSliceMonthsHolesUtil({
        apply: false,
        dateFrom: new Date("2026-09-01T00:00:00.000Z"),
      }),
    ).rejects.toThrow(/dateFrom and dateTo/);
  });

  it("rematerializes each konk separately", async () => {
    await seedMonth("air", "air-1", "2026-09-01", {
      "2026-09-02": { stock: 1, price: 1 },
      "2026-09-04": { stock: 1, price: 1 },
    });
    await seedMonth("svbum", "svbum-1", "2026-09-01", {
      "2026-09-02": { stock: 2, price: 2 },
      "2026-09-04": { stock: 2, price: 2 },
    });
    await seedMonth("balun", "balun-1", "2026-09-01", {
      "2026-09-02": { stock: 2, price: 2 },
      "2026-09-04": { stock: 2, price: 2 },
    });

    await fillSkuSliceMonthsHolesUtil({ apply: true });
    expect(materializeSkuSliceSalesDateRange).toHaveBeenCalledTimes(2);
    expect(
      vi.mocked(materializeSkuSliceSalesDateRange).mock.calls.map((c) => c[0].konkName),
    ).toEqual(["air", "svbum"]);
  });

  it("skips inactive konk even when requested explicitly", async () => {
    await seedMonth("balun", "balun-1", "2026-09-01", {
      "2026-09-02": { stock: 2, price: 2 },
      "2026-09-04": { stock: 2, price: 2 },
    });
    const result = await fillSkuSliceMonthsHolesUtil({ apply: true, konkName: "balun" });
    expect(result.konkCount).toBe(0);
    expect(result.fixedDays).toBe(0);
    expect(materializeSkuSliceSalesDateRange).not.toHaveBeenCalled();
  });

  it("aborts before writing when signal is aborted", async () => {
    await seedMonth("air", "air-1", "2026-09-01", {
      "2026-09-02": { stock: 1, price: 1 },
      "2026-09-04": { stock: 1, price: 1 },
    });
    await expect(
      fillSkuSliceMonthsHolesUtil({
        apply: true,
        konkName: "air",
        signal: AbortSignal.abort(),
      }),
    ).rejects.toThrow(/aborted/i);
    expect(await getDayPoint("air", "air-1", new Date("2026-09-03T00:00:00.000Z"))).toBeNull();
  });

  it("does not rematerialize when nothing was filled", async () => {
    await seedMonth("svbum", "svbum-1", "2026-09-01", {
      "2026-09-02": { stock: 1, price: 1 },
    });
    const result = await fillSkuSliceMonthsHolesUtil({ apply: true });
    expect(result.konkCount).toBe(1);
    expect(result.fixedDays).toBe(0);
    expect(materializeSkuSliceSalesDateRange).not.toHaveBeenCalled();
  });
});
