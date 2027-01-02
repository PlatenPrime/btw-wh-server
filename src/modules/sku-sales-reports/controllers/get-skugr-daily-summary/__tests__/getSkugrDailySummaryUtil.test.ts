import { beforeEach, describe, expect, it } from "vitest";
import { Konk } from "../../../../konks/models/Konk.js";
import { Sku } from "../../../../skus/models/Sku.js";
import { Skugr } from "../../../../skugrs/models/Skugr.js";
import { getSkugrDailySummaryUtil } from "../utils/getSkugrDailySummaryUtil.js";
import { seedSkuSliceMonthDay } from "../../../../sku-slices/utils/seedSkuSliceMonthDay.js";
import { SkuSliceMonth } from "../../../../sku-slices/models/SkuSliceMonth.js";

describe("getSkugrDailySummaryUtil", () => {
  beforeEach(async () => {
    await Konk.deleteMany({});
    await Sku.deleteMany({});
    await Skugr.deleteMany({});
    await SkuSliceMonth.deleteMany({});
  });

  it("zeros sales on recount day in skugr summary", async () => {
    await Konk.create({
      name: "agg-k-rec",
      title: "K rec",
      url: "https://e.com/k",
      imageUrl: "https://e.com/k.png",
      recountDays: ["2026-06-02"],
    });
    const sku = await Sku.create({
      konkName: "agg-k-rec",
      prodName: "p1",
      productId: "agg-k-rec-a",
      title: "A",
      url: "https://e.com/a",
    });
    const skugr = await Skugr.create({
      konkName: "agg-k-rec",
      prodName: "p1",
      title: "G rec",
      url: "https://e.com/g",
      isSliced: true,
      skus: [sku._id],
    });
    const d1 = new Date("2026-06-01T00:00:00.000Z");
    const d2 = new Date("2026-06-02T00:00:00.000Z");
    await seedSkuSliceMonthDay("agg-k-rec", d1, { "agg-k-rec-a": { stock: 10, price: 2 } });
    await seedSkuSliceMonthDay("agg-k-rec", d2, { "agg-k-rec-a": { stock: 8, price: 2 } });
    const result = await getSkugrDailySummaryUtil({
      skugrId: skugr._id.toString(),
      dateFrom: d1,
      dateTo: d2,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data[1]!.sales).toBe(0);
    expect(result.data[1]!.revenue).toBe(0);
    expect(result.totals).toEqual({
      sales: 0,
      revenue: 0,
      stockChange: -2,
    });
  });

  it("aggregates stock, sales and revenue across skus by calendar day", async () => {
    const s1 = await Sku.create({
      konkName: "agg-k",
      prodName: "p1",
      productId: "agg-k-a",
      title: "A",
      url: "https://e.com/a",
    });
    const s2 = await Sku.create({
      konkName: "agg-k",
      prodName: "p1",
      productId: "agg-k-b",
      title: "B",
      url: "https://e.com/b",
    });
    const skugr = await Skugr.create({
      konkName: "agg-k",
      prodName: "p1",
      title: "G",
      url: "https://e.com/g",
      isSliced: true,
      skus: [s1._id, s2._id],
    });

    const d1 = new Date("2026-06-01T00:00:00.000Z");
    const d2 = new Date("2026-06-02T00:00:00.000Z");
    await seedSkuSliceMonthDay("agg-k", d1, {
      "agg-k-a": { stock: 10, price: 2 },
      "agg-k-b": { stock: 5, price: 4 },
    });
    await seedSkuSliceMonthDay("agg-k", d2, {
      "agg-k-a": { stock: 8, price: 2 },
      "agg-k-b": { stock: 3, price: 4 },
    });

    const result = await getSkugrDailySummaryUtil({
      skugrId: skugr._id.toString(),
      dateFrom: d1,
      dateTo: d2,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data).toHaveLength(2);
    expect(result.data[0]).toMatchObject({
      date: d1.toISOString(),
      stock: 15,
      sales: 0,
      revenue: 0,
    });
    expect(result.data[1]).toMatchObject({
      date: d2.toISOString(),
      stock: 11,
      sales: 4,
      revenue: 12,
    });
    expect(result.totals).toEqual({
      sales: 4,
      revenue: 12,
      stockChange: -4,
    });
  });

  it("sets stockChange to 0 when the range is a single day", async () => {
    const sku = await Sku.create({
      konkName: "agg-k-one",
      prodName: "p1",
      productId: "agg-k-one-a",
      title: "A",
      url: "https://e.com/a",
    });
    const skugr = await Skugr.create({
      konkName: "agg-k-one",
      prodName: "p1",
      title: "G one",
      url: "https://e.com/g",
      isSliced: true,
      skus: [sku._id],
    });
    const d1 = new Date("2026-06-01T00:00:00.000Z");
    await seedSkuSliceMonthDay("agg-k-one", d1, { "agg-k-one-a": { stock: 7, price: 3 } });
    const result = await getSkugrDailySummaryUtil({
      skugrId: skugr._id.toString(),
      dateFrom: d1,
      dateTo: d1,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.totals).toEqual({
      sales: 0,
      revenue: 0,
      stockChange: 0,
    });
  });

  it("returns ok false when skugr missing", async () => {
    const r = await getSkugrDailySummaryUtil({
      skugrId: "507f1f77bcf86cd799439011",
      dateFrom: new Date("2026-06-01T00:00:00.000Z"),
      dateTo: new Date("2026-06-01T00:00:00.000Z"),
    });
    expect(r.ok).toBe(false);
  });

  it("returns ok false when skugr has no reportable skus", async () => {
    const skugr = await Skugr.create({
      konkName: "agg-k",
      prodName: "p1",
      title: "Empty",
      url: "https://e.com/e",
      isSliced: true,
      skus: [],
    });
    const r = await getSkugrDailySummaryUtil({
      skugrId: skugr._id.toString(),
      dateFrom: new Date("2026-06-01T00:00:00.000Z"),
      dateTo: new Date("2026-06-01T00:00:00.000Z"),
    });
    expect(r.ok).toBe(false);
  });
});
