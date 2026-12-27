import { beforeEach, describe, expect, it, vi } from "vitest";
import { Sku } from "../../../../../skus/models/Sku.js";
import { ApiTaskAbortedError } from "../../../../../apitasks/kinds/apiTaskRunTypes.js";
import { patchSkuSliceByDatePeriodsUtil } from "../patchSkuSliceByDatePeriodsUtil.js";
import { seedSkuSliceMonthDay } from "../../../../utils/seedSkuSliceMonthDay.js";
import { SkuSliceMonth } from "../../../../models/SkuSliceMonth.js";
import { getDayPoint } from "../../../../utils/skuSliceMonthStore.js";

describe("patchSkuSliceByDatePeriodsUtil", () => {
  beforeEach(async () => {
    await Sku.deleteMany({});
    await SkuSliceMonth.deleteMany({});
  });

  it("writes same values across multiple periods", async () => {
    const sku = await Sku.create({
      konkName: "perfect",
      prodName: "pd",
      productId: "perfect-periods",
      title: "T",
      url: "https://perfect.example/p",
    });
    const d1 = new Date("2026-09-20T00:00:00.000Z");
    const d2 = new Date("2026-09-21T00:00:00.000Z");
    const d10 = new Date("2026-09-30T00:00:00.000Z");
    await seedSkuSliceMonthDay("perfect", d2, { "perfect-periods": { stock: 60, price: 5.5 } });

    const result = await patchSkuSliceByDatePeriodsUtil({
      skuId: sku._id.toString(),
      periods: [
        { dateFrom: d1, dateTo: d2 },
        { dateFrom: d10, dateTo: d10 },
      ],
      stock: 3,
      price: 110,
    });

    expect(result).not.toBeNull();
    expect(result!.productId).toBe("perfect-periods");
    expect(result!.updatedCount).toBe(3);
    expect(result!.days).toHaveLength(3);
    expect(result!.periods).toHaveLength(2);
    expect(result!.days[0]).toMatchObject({
      date: d1,
      previous: null,
      created: true,
    });
    expect(result!.days[1]).toMatchObject({
      date: d2,
      previous: { stock: 60, price: 5.5 },
      created: false,
    });
    expect(result!.days[2]).toMatchObject({
      date: d10,
      previous: null,
      created: true,
    });

    for (const date of [d1, d2, d10]) {
      expect(await getDayPoint("perfect", "perfect-periods", date)).toEqual({
        stock: 3,
        price: 110,
      });
    }
  });

  it("dedupes overlapping periods to unique days", async () => {
    const sku = await Sku.create({
      konkName: "perfect",
      prodName: "pd",
      productId: "perfect-overlap",
      title: "T",
      url: "https://perfect.example/o",
    });

    const result = await patchSkuSliceByDatePeriodsUtil({
      skuId: sku._id.toString(),
      periods: [
        {
          dateFrom: new Date("2026-09-20T00:00:00.000Z"),
          dateTo: new Date("2026-09-22T00:00:00.000Z"),
        },
        {
          dateFrom: new Date("2026-09-21T00:00:00.000Z"),
          dateTo: new Date("2026-09-23T00:00:00.000Z"),
        },
      ],
      stock: 3,
      price: 110,
    });

    expect(result).not.toBeNull();
    expect(result!.updatedCount).toBe(4);
    expect(result!.days).toHaveLength(4);
  });

  it("returns null when sku is missing", async () => {
    const result = await patchSkuSliceByDatePeriodsUtil({
      skuId: "69a2de17f8a2a9cb9a8a75df",
      periods: [
        {
          dateFrom: new Date("2026-09-20T00:00:00.000Z"),
          dateTo: new Date("2026-09-21T00:00:00.000Z"),
        },
      ],
      stock: 1,
      price: 2,
    });
    expect(result).toBeNull();
  });

  it("reports progress and respects abort signal", async () => {
    const sku = await Sku.create({
      konkName: "perfect",
      prodName: "pd",
      productId: "perfect-periods-progress",
      title: "T",
      url: "https://perfect.example/pp",
    });
    const onProgress = vi.fn();
    const result = await patchSkuSliceByDatePeriodsUtil(
      {
        skuId: sku._id.toString(),
        periods: [
          {
            dateFrom: new Date("2026-09-20T00:00:00.000Z"),
            dateTo: new Date("2026-09-21T00:00:00.000Z"),
          },
        ],
        stock: 1,
        price: 2,
      },
      { onProgress },
    );
    expect(result).not.toBeNull();
    expect(onProgress).toHaveBeenCalled();
    expect(onProgress.mock.calls.at(-1)?.[2]).toBe("rematerialize");

    await expect(
      patchSkuSliceByDatePeriodsUtil(
        {
          skuId: sku._id.toString(),
          periods: [
            {
              dateFrom: new Date("2026-09-20T00:00:00.000Z"),
              dateTo: new Date("2026-09-21T00:00:00.000Z"),
            },
          ],
          stock: 1,
          price: 2,
        },
        { signal: AbortSignal.abort() },
      ),
    ).rejects.toBeInstanceOf(ApiTaskAbortedError);
  });

  it("rejects inactive competitor without writing", async () => {
    const sku = await Sku.create({
      konkName: "balun",
      prodName: "pd",
      productId: "balun-periods",
      title: "T",
      url: "https://balun.example/periods",
    });
    await seedSkuSliceMonthDay("balun", new Date("2026-09-20T00:00:00.000Z"), {
      "balun-periods": { stock: 5, price: 1 },
    });

    await expect(
      patchSkuSliceByDatePeriodsUtil({
        skuId: sku._id.toString(),
        periods: [
          {
            dateFrom: new Date("2026-09-20T00:00:00.000Z"),
            dateTo: new Date("2026-09-21T00:00:00.000Z"),
          },
        ],
        stock: 1,
        price: 2,
      }),
    ).rejects.toMatchObject({ code: "INACTIVE_COMPETITOR" });
    expect(
      await getDayPoint("balun", "balun-periods", new Date("2026-09-20T00:00:00.000Z")),
    ).toEqual({ stock: 5, price: 1 });
  });
});
