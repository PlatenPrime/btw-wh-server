import { beforeEach, describe, expect, it } from "vitest";
import { Sku } from "../../../skus/models/Sku.js";
import { ApiTaskAbortedError } from "../../../apitasks/kinds/apiTaskRunTypes.js";
import { SkuSliceMonth } from "../../models/SkuSliceMonth.js";
import { getDayPoint } from "../skuSliceMonthStore.js";
import { seedSkuSliceMonthDay } from "../seedSkuSliceMonthDay.js";
import { correctSkuPackFlipUtil } from "../correctSkuPackFlipUtil.js";

describe("correctSkuPackFlipUtil", () => {
  beforeEach(async () => {
    await Sku.deleteMany({});
    await SkuSliceMonth.deleteMany({});
  });

  it("throws when aborted before work", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      correctSkuPackFlipUtil(
        { skuId: "507f1f77bcf86cd799439011", anchorDates: ["2026-12-20"] },
        { signal: controller.signal },
      ),
    ).rejects.toBeInstanceOf(ApiTaskAbortedError);
  });

  it("returns preview fail codes", async () => {
    expect(
      await correctSkuPackFlipUtil({
        skuId: "507f1f77bcf86cd799439011",
        anchorDates: ["2026-12-20"],
      }),
    ).toMatchObject({ ok: false, code: "SKU_NOT_FOUND" });
  });

  it("writes rescale days, keeps anchors, and expands the plateau", async () => {
    const sku = await Sku.create({
      konkName: "perfect",
      prodName: "candles",
      productId: "doj-1",
      title: "Candles",
      url: "https://perfect.example/1",
    });
    await seedSkuSliceMonthDay("perfect", new Date("2026-12-20T00:00:00.000Z"), {
      "doj-1": { stock: 3864, price: 6.27 },
    });
    await seedSkuSliceMonthDay("perfect", new Date("2026-12-21T00:00:00.000Z"), {
      "doj-1": { stock: 322, price: 63.92 },
    });
    await seedSkuSliceMonthDay("perfect", new Date("2026-12-22T00:00:00.000Z"), {
      "doj-1": { stock: 322, price: 63.92 },
    });
    await seedSkuSliceMonthDay("perfect", new Date("2026-12-23T00:00:00.000Z"), {
      "doj-1": { stock: 3864, price: 6.27 },
    });

    const progress: string[] = [];
    const result = await correctSkuPackFlipUtil(
      {
        skuId: sku._id.toString(),
        anchorDates: ["2026-12-20", "2026-12-23"],
      },
      {
        onProgress: (_done, _total, message) => {
          if (message) progress.push(message);
        },
      },
    );
    expect(progress).toEqual(["2026-12-21", "2026-12-22"]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.applied).toBe(true);
    expect(result.patches).toHaveLength(2);
    expect(await getDayPoint("perfect", "doj-1", new Date("2026-12-20T00:00:00.000Z"))).toEqual({
      stock: 3864,
      price: 6.27,
    });
    expect(await getDayPoint("perfect", "doj-1", new Date("2026-12-21T00:00:00.000Z"))).toEqual({
      stock: 3864,
      price: 5.33,
    });
    expect(await getDayPoint("perfect", "doj-1", new Date("2026-12-22T00:00:00.000Z"))).toEqual({
      stock: 3864,
      price: 5.33,
    });
  });

  it("does not write when anchors miss the segment", async () => {
    const sku = await Sku.create({
      konkName: "perfect",
      prodName: "candles",
      productId: "doj-1",
      title: "Candles",
      url: "https://perfect.example/1",
    });
    await seedSkuSliceMonthDay("perfect", new Date("2026-12-20T00:00:00.000Z"), {
      "doj-1": { stock: 3864, price: 6.27 },
    });
    await seedSkuSliceMonthDay("perfect", new Date("2026-12-21T00:00:00.000Z"), {
      "doj-1": { stock: 322, price: 63.92 },
    });
    await seedSkuSliceMonthDay("perfect", new Date("2026-12-22T00:00:00.000Z"), {
      "doj-1": { stock: 3864, price: 6.27 },
    });
    await seedSkuSliceMonthDay("perfect", new Date("2026-12-23T00:00:00.000Z"), {
      "doj-1": { stock: 3864, price: 6.27 },
    });

    const result = await correctSkuPackFlipUtil({
      skuId: sku._id.toString(),
      anchorDates: ["2026-12-23"],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.applied).toBe(false);
    expect(await getDayPoint("perfect", "doj-1", new Date("2026-12-21T00:00:00.000Z"))).toEqual({
      stock: 322,
      price: 63.92,
    });
  });

  it("rejects inactive competitor without writing history", async () => {
    const sku = await Sku.create({
      konkName: "dojdevik",
      prodName: "candles",
      productId: "doj-1",
      title: "Candles",
      url: "https://dojdevik.example/1",
    });
    await seedSkuSliceMonthDay("dojdevik", new Date("2026-12-20T00:00:00.000Z"), {
      "doj-1": { stock: 3864, price: 6.27 },
    });
    await seedSkuSliceMonthDay("dojdevik", new Date("2026-12-21T00:00:00.000Z"), {
      "doj-1": { stock: 322, price: 63.92 },
    });
    await seedSkuSliceMonthDay("dojdevik", new Date("2026-12-22T00:00:00.000Z"), {
      "doj-1": { stock: 3864, price: 6.27 },
    });

    await expect(
      correctSkuPackFlipUtil({
        skuId: sku._id.toString(),
        anchorDates: ["2026-12-20"],
      }),
    ).rejects.toMatchObject({ code: "INACTIVE_COMPETITOR" });
    expect(await getDayPoint("dojdevik", "doj-1", new Date("2026-12-21T00:00:00.000Z"))).toEqual({
      stock: 322,
      price: 63.92,
    });
  });
});
