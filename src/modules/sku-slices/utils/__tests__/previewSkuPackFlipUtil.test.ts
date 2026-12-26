import { beforeEach, describe, expect, it } from "vitest";
import { Sku } from "../../../skus/models/Sku.js";
import { SkuSliceMonth } from "../../models/SkuSliceMonth.js";
import { seedSkuSliceMonthDay } from "../seedSkuSliceMonthDay.js";
import { previewSkuPackFlipUtil } from "../previewSkuPackFlipUtil.js";

async function seedCandles(skuProductId = "doj-1") {
  const sku = await Sku.create({
    konkName: "dojdevik",
    prodName: "candles",
    productId: skuProductId,
    title: "Candles",
    url: `https://dojdevik.example/${skuProductId}`,
  });
  await seedSkuSliceMonthDay("dojdevik", new Date("2026-12-20T00:00:00.000Z"), {
    [skuProductId]: { stock: 3864, price: 6.27 },
  });
  await seedSkuSliceMonthDay("dojdevik", new Date("2026-12-21T00:00:00.000Z"), {
    [skuProductId]: { stock: 322, price: 63.92 },
  });
  await seedSkuSliceMonthDay("dojdevik", new Date("2026-12-22T00:00:00.000Z"), {
    [skuProductId]: { stock: 322, price: 63.92 },
  });
  await seedSkuSliceMonthDay("dojdevik", new Date("2026-12-23T00:00:00.000Z"), {
    [skuProductId]: { stock: 3864, price: 6.27 },
  });
  return sku;
}

describe("previewSkuPackFlipUtil", () => {
  beforeEach(async () => {
    await Sku.deleteMany({});
    await SkuSliceMonth.deleteMany({});
  });

  it("returns not-found codes", async () => {
    expect(await previewSkuPackFlipUtil({ skuId: "507f1f77bcf86cd799439011" })).toMatchObject({
      ok: false,
      code: "SKU_NOT_FOUND",
    });
  });

  it("returns NO_KONK_NAME when sku has empty konkName", async () => {
    const sku = await Sku.create({
      konkName: "dojdevik",
      prodName: "candles",
      productId: "tmp-konk",
      title: "Candles",
      url: "https://dojdevik.example/konk",
    });
    await Sku.updateOne({ _id: sku._id }, { $set: { konkName: "   " } });
    expect(await previewSkuPackFlipUtil({ skuId: sku._id.toString() })).toMatchObject({
      ok: false,
      code: "NO_KONK_NAME",
    });
  });

  it("returns NO_PRODUCT_ID when sku has empty productId", async () => {
    const sku = await Sku.create({
      konkName: "dojdevik",
      prodName: "candles",
      productId: "tmp-empty",
      title: "Candles",
      url: "https://dojdevik.example/empty",
    });
    await Sku.updateOne({ _id: sku._id }, { $set: { productId: "   " } });
    expect(await previewSkuPackFlipUtil({ skuId: sku._id.toString() })).toMatchObject({
      ok: false,
      code: "NO_PRODUCT_ID",
    });
  });

  it("returns suggested anchors and rescale preview without writing", async () => {
    const sku = await seedCandles();
    const result = await previewSkuPackFlipUtil({
      skuId: sku._id.toString(),
      dateFrom: new Date("2026-12-21T00:00:00.000Z"),
      dateTo: new Date("2026-12-21T00:00:00.000Z"),
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.suggestedAnchorDates).toEqual(["2026-12-20", "2026-12-23"]);
    expect(result.days.find((d) => d.date === "2026-12-21")).toMatchObject({
      action: "rescale",
      to: { stock: 3864, price: 5.33 },
      inWindow: true,
    });
    expect(result.days.find((d) => d.date === "2026-12-22")?.inWindow).toBe(false);
  });

  it("recomputes preview from confirmed anchors", async () => {
    const sku = await seedCandles();
    const result = await previewSkuPackFlipUtil({
      skuId: sku._id.toString(),
      anchorDates: ["2026-12-20"],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.days.find((d) => d.date === "2026-12-20")?.action).toBe("anchor");
    expect(result.days.find((d) => d.date === "2026-12-22")?.action).toBe("rescale");
  });

  it("returns empty preview when the sku has no slice history", async () => {
    const sku = await Sku.create({
      konkName: "dojdevik",
      prodName: "candles",
      productId: "doj-empty",
      title: "Candles",
      url: "https://dojdevik.example/empty-hist",
    });
    const result = await previewSkuPackFlipUtil({ skuId: sku._id.toString() });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.segments).toEqual([]);
    expect(result.days).toEqual([]);
  });

  it("marks inWindow from a one-sided dateFrom bound", async () => {
    const sku = await seedCandles("doj-window");
    const result = await previewSkuPackFlipUtil({
      skuId: sku._id.toString(),
      dateFrom: new Date("2026-12-22T00:00:00.000Z"),
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.days.find((d) => d.date === "2026-12-21")?.inWindow).toBe(false);
    expect(result.days.find((d) => d.date === "2026-12-22")?.inWindow).toBe(true);
    expect(result.segments[0]?.suggestedAnchorDates).toEqual(["2026-12-20", "2026-12-23"]);
  });

  it("marks inWindow from a one-sided dateTo bound", async () => {
    const sku = await seedCandles("doj-window-to");
    const result = await previewSkuPackFlipUtil({
      skuId: sku._id.toString(),
      dateTo: new Date("2026-12-21T00:00:00.000Z"),
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.days.find((d) => d.date === "2026-12-21")?.inWindow).toBe(true);
    expect(result.days.find((d) => d.date === "2026-12-22")?.inWindow).toBe(false);
  });
});
