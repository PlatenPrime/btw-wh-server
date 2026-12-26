import { beforeEach, describe, expect, it } from "vitest";
import { Sku } from "../../../skus/models/Sku.js";
import { SkuSliceMonth } from "../../models/SkuSliceMonth.js";
import { seedSkuSliceMonthDay } from "../seedSkuSliceMonthDay.js";
import { reviewPackFlipPlateausUtil } from "../reviewPackFlipPlateausUtil.js";

const D20 = new Date("2026-12-20T00:00:00.000Z");
const D21 = new Date("2026-12-21T00:00:00.000Z");
const D22 = new Date("2026-12-22T00:00:00.000Z");
const D23 = new Date("2026-12-23T00:00:00.000Z");
const D24 = new Date("2026-12-24T00:00:00.000Z");

describe("reviewPackFlipPlateausUtil", () => {
  beforeEach(async () => {
    await Sku.deleteMany({});
    await SkuSliceMonth.deleteMany({});
  });

  it("returns empty result for empty dates", async () => {
    const result = await reviewPackFlipPlateausUtil({ dates: [], konkName: "dojdevik" });
    expect(result).toEqual({
      konkName: "dojdevik",
      dates: [],
      patched: [],
      priceOnly: [],
      ambiguous: [],
    });
  });

  it("finds a two-day discounted plateau and expands beyond the UI window", async () => {
    const sku = await Sku.create({
      konkName: "dojdevik",
      prodName: "candles",
      productId: "dojdevik-603572094",
      title: "Свічки 12 штук",
      url: "https://dojdevik.example/1",
      imageUrl: "https://cdn.example/c.webp",
    });
    await seedSkuSliceMonthDay("dojdevik", D20, {
      "dojdevik-603572094": { stock: 3864, price: 6.27 },
    });
    await seedSkuSliceMonthDay("dojdevik", D21, {
      "dojdevik-603572094": { stock: 322, price: 63.92 },
    });
    await seedSkuSliceMonthDay("dojdevik", D22, {
      "dojdevik-603572094": { stock: 322, price: 63.92 },
    });
    await seedSkuSliceMonthDay("dojdevik", D23, {
      "dojdevik-603572094": { stock: 3864, price: 6.27 },
    });

    const result = await reviewPackFlipPlateausUtil({
      dates: [D21],
      konkName: "dojdevik",
    });

    expect(result.patched).toHaveLength(1);
    expect(result.patched[0]).toMatchObject({
      productId: "dojdevik-603572094",
      skuId: sku._id.toString(),
      date: "2026-12-21",
      factor: 12,
      patched: { stock: 3864, price: 5.33 },
      segmentDateFrom: "2026-12-21",
      segmentDateTo: "2026-12-22",
      suggestedAnchorDates: ["2026-12-20", "2026-12-23"],
      imageUrl: "https://cdn.example/c.webp",
    });
  });

  it("reports price-only from the old detector without patching", async () => {
    await seedSkuSliceMonthDay("perfect", D20, { "perfect-1": { stock: 100, price: 100 } });
    await seedSkuSliceMonthDay("perfect", D21, { "perfect-1": { stock: 95, price: 1 } });

    const result = await reviewPackFlipPlateausUtil({
      dates: [D20, D21],
      konkName: "perfect",
    });
    expect(result.patched).toEqual([]);
    expect(result.priceOnly).toEqual([
      expect.objectContaining({ productId: "perfect-1", kind: "price-only", factor: 100 }),
    ]);
  });

  it("fills empty sku meta when the product has no Sku document", async () => {
    await seedSkuSliceMonthDay("dojdevik", D20, { "orphan-1": { stock: 3864, price: 6.27 } });
    await seedSkuSliceMonthDay("dojdevik", D21, { "orphan-1": { stock: 322, price: 63.92 } });
    await seedSkuSliceMonthDay("dojdevik", D22, { "orphan-1": { stock: 3864, price: 6.27 } });

    const result = await reviewPackFlipPlateausUtil({
      dates: [D20, D21, D22],
      konkName: "dojdevik",
    });
    expect(result.patched[0]).toMatchObject({
      productId: "orphan-1",
      skuId: "",
      imageUrl: "",
    });
  });

  it("lists an open plateau as ambiguous", async () => {
    await seedSkuSliceMonthDay("dojdevik", D23, {
      "doj-open": { stock: 3864, price: 6.27 },
    });
    await seedSkuSliceMonthDay("dojdevik", D24, {
      "doj-open": { stock: 322, price: 63.92 },
    });

    const result = await reviewPackFlipPlateausUtil({
      dates: [D23, D24],
      konkName: "dojdevik",
    });
    expect(result.patched).toEqual([]);
    expect(result.ambiguous[0]).toMatchObject({
      productId: "doj-open",
      kind: "ambiguous",
      date: "2026-12-24",
    });
  });
});
