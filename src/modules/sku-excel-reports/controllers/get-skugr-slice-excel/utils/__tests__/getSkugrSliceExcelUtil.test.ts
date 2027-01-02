import ExcelJS from "exceljs";
import { beforeEach, describe, expect, it } from "vitest";
import { Sku } from "../../../../../skus/models/Sku.js";
import { Skugr } from "../../../../../skugrs/models/Skugr.js";
import { getSkugrSliceExcelUtil } from "../getSkugrSliceExcelUtil.js";
import { seedSkuSliceMonthDay } from "../../../../../sku-slices/utils/seedSkuSliceMonthDay.js";
import { SkuSliceMonth } from "../../../../../sku-slices/models/SkuSliceMonth.js";

describe("getSkugrSliceExcelUtil", () => {
  beforeEach(async () => {
    await Sku.deleteMany({});
    await Skugr.deleteMany({});
    await SkuSliceMonth.deleteMany({});
  });

  it("returns ok false when skugr has no skus", async () => {
    const skugr = await Skugr.create({
      konkName: "x",
      prodName: "y",
      title: "Empty",
      url: "https://e.com/g",
      isSliced: true,
      skus: [],
    });

    const result = await getSkugrSliceExcelUtil({
      skugrId: skugr._id.toString(),
      dateFrom: new Date("2026-06-01T00:00:00.000Z"),
      dateTo: new Date("2026-06-01T00:00:00.000Z"),
    });
    expect(result.ok).toBe(false);
  });

  it("returns excel buffer and filename for skugr with slice data", async () => {
    const sku = await Sku.create({
      konkName: "slice-gr",
      prodName: "pr",
      productId: "slice-gr-1",
      title: "Item",
      url: "https://e.com/s",
    });
    const skugr = await Skugr.create({
      konkName: "slice-gr",
      prodName: "pr",
      title: "Grp",
      url: "https://e.com/g",
      isSliced: true,
      skus: [sku._id],
    });
    await seedSkuSliceMonthDay("slice-gr", new Date("2026-06-01T00:00:00.000Z"), {
      "slice-gr-1": { stock: 3, price: 7 },
    });

    const result = await getSkugrSliceExcelUtil({
      skugrId: skugr._id.toString(),
      dateFrom: new Date("2026-06-01T00:00:00.000Z"),
      dateTo: new Date("2026-06-01T00:00:00.000Z"),
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(Buffer.isBuffer(result.buffer)).toBe(true);
    expect(result.fileName).toContain("sku_slice_skugr_");
  });

  it("sortBy=stock desc orders by last-day stock", async () => {
    const low = await Sku.create({
      konkName: "st-gr",
      prodName: "pr",
      productId: "low-stock",
      title: "Low",
      url: "https://e.com/low",
    });
    const high = await Sku.create({
      konkName: "st-gr",
      prodName: "pr",
      productId: "high-stock",
      title: "High",
      url: "https://e.com/high",
    });
    const skugr = await Skugr.create({
      konkName: "st-gr",
      prodName: "pr",
      title: "Grp",
      url: "https://e.com/g",
      isSliced: true,
      skus: [low._id, high._id],
    });
    const d1 = new Date("2026-06-01T00:00:00.000Z");
    const d2 = new Date("2026-06-02T00:00:00.000Z");
    await seedSkuSliceMonthDay("st-gr", d1, {
      "low-stock": { stock: 20, price: 1 },
      "high-stock": { stock: 3, price: 1 },
    });
    await seedSkuSliceMonthDay("st-gr", d2, {
      "low-stock": { stock: 2, price: 1 },
      "high-stock": { stock: 9, price: 1 },
    });

    const result = await getSkugrSliceExcelUtil({
      skugrId: skugr._id.toString(),
      dateFrom: d1,
      dateTo: d2,
      metrics: ["stock"],
      sortBy: "stock",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(result.buffer as unknown as ArrayBuffer);
    const ws = wb.getWorksheet("Срез");
    expect(ws?.getRow(2).getCell(1).value).toBe("high-stock");
    expect(ws?.getRow(3).getCell(1).value).toBe("low-stock");
  });
});
