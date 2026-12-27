import { beforeEach, describe, expect, it, vi } from "vitest";
import { Sku } from "../../../../../skus/models/Sku.js";
import { ApiTaskAbortedError } from "../../../../../apitasks/kinds/apiTaskRunTypes.js";
import { SkuSliceMonth } from "../../../../models/SkuSliceMonth.js";
import { getDayPoint } from "../../../../utils/skuSliceMonthStore.js";
import { seedSkuSliceMonthDay } from "../../../../utils/seedSkuSliceMonthDay.js";
import { patchSkuSliceByDateUtil } from "../patchSkuSliceByDateUtil.js";

describe("patchSkuSliceByDateUtil", () => {
  beforeEach(async () => {
    await Sku.deleteMany({});
    await SkuSliceMonth.deleteMany({});
  });

  it("overwrites existing point and returns previous", async () => {
    const sku = await Sku.create({
      konkName: "perfect",
      prodName: "pd",
      productId: "perfect-9710",
      title: "Napkins",
      url: "https://perfect.example/9710",
    });
    const date = new Date("2026-09-20T00:00:00.000Z");
    await seedSkuSliceMonthDay("perfect", date, {
      "perfect-9710": { stock: 60, price: 5.5 },
    });

    const result = await patchSkuSliceByDateUtil({
      skuId: sku._id.toString(),
      date,
      stock: 3,
      price: 110,
    });

    expect(result).toEqual({
      productId: "perfect-9710",
      date,
      stock: 3,
      price: 110,
      previous: { stock: 60, price: 5.5 },
      created: false,
    });

    expect(await getDayPoint("perfect", "perfect-9710", date)).toEqual({
      stock: 3,
      price: 110,
    });
  });

  it("creates missing productId key when other keys exist", async () => {
    const sku = await Sku.create({
      konkName: "perfect",
      prodName: "pd",
      productId: "perfect-1",
      title: "T",
      url: "https://perfect.example/1",
    });
    const date = new Date("2026-09-20T00:00:00.000Z");
    await seedSkuSliceMonthDay("perfect", date, {
      "perfect-other": { stock: 1, price: 2 },
    });

    const result = await patchSkuSliceByDateUtil({
      skuId: sku._id.toString(),
      date,
      stock: 0,
      price: -1,
    });

    expect(result?.previous).toBeNull();
    expect(result?.created).toBe(true);
    expect(result?.stock).toBe(0);
    expect(result?.price).toBe(-1);

    expect(await getDayPoint("perfect", "perfect-1", date)).toEqual({
      stock: 0,
      price: -1,
    });
    expect(await getDayPoint("perfect", "perfect-other", date)).toEqual({
      stock: 1,
      price: 2,
    });
  });

  it("upserts month day when missing for date", async () => {
    const sku = await Sku.create({
      konkName: "perfect",
      prodName: "pd",
      productId: "perfect-1",
      title: "T",
      url: "https://perfect.example/1",
    });

    const date = new Date("2026-09-20T00:00:00.000Z");
    const result = await patchSkuSliceByDateUtil({
      skuId: sku._id.toString(),
      date,
      stock: 1,
      price: 2,
    });

    expect(result).toEqual({
      productId: "perfect-1",
      date,
      stock: 1,
      price: 2,
      previous: null,
      created: true,
    });

    expect(await getDayPoint("perfect", "perfect-1", date)).toEqual({
      stock: 1,
      price: 2,
    });
  });

  it("returns null when sku is missing", async () => {
    const result = await patchSkuSliceByDateUtil({
      skuId: "69a2de17f8a2a9cb9a8a75df",
      date: new Date("2026-09-20T00:00:00.000Z"),
      stock: 1,
      price: 2,
    });
    expect(result).toBeNull();
  });

  it("reports progress and respects abort signal", async () => {
    const sku = await Sku.create({
      konkName: "perfect",
      prodName: "pd",
      productId: "perfect-progress",
      title: "T",
      url: "https://perfect.example/progress",
    });
    const onProgress = vi.fn();
    const result = await patchSkuSliceByDateUtil(
      {
        skuId: sku._id.toString(),
        date: new Date("2026-09-20T00:00:00.000Z"),
        stock: 1,
        price: 2,
      },
      { onProgress },
    );
    expect(result).not.toBeNull();
    expect(onProgress).toHaveBeenCalledWith(1, 1, "perfect-progress");

    await expect(
      patchSkuSliceByDateUtil(
        {
          skuId: sku._id.toString(),
          date: new Date("2026-09-20T00:00:00.000Z"),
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
      productId: "balun-1",
      title: "T",
      url: "https://balun.example/1",
    });
    const date = new Date("2026-09-20T00:00:00.000Z");
    await seedSkuSliceMonthDay("balun", date, {
      "balun-1": { stock: 4, price: 2 },
    });

    await expect(
      patchSkuSliceByDateUtil({
        skuId: sku._id.toString(),
        date,
        stock: 1,
        price: 1,
      }),
    ).rejects.toMatchObject({ code: "INACTIVE_COMPETITOR" });
    expect(await getDayPoint("balun", "balun-1", date)).toEqual({ stock: 4, price: 2 });
  });
});
