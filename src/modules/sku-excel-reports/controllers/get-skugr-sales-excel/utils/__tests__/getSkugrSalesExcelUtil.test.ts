import ExcelJS from "exceljs";
import { beforeEach, describe, expect, it } from "vitest";
import { Sku } from "../../../../../skus/models/Sku.js";
import { Skugr } from "../../../../../skugrs/models/Skugr.js";
import { getSkugrSalesExcelUtil } from "../getSkugrSalesExcelUtil.js";
import { seedSkuSliceMonthDay } from "../../../../../sku-slices/utils/seedSkuSliceMonthDay.js";
import { SkuSliceMonth } from "../../../../../sku-slices/models/SkuSliceMonth.js";

describe("getSkugrSalesExcelUtil", () => {
  beforeEach(async () => {
    await Sku.deleteMany({});
    await Skugr.deleteMany({});
    await SkuSliceMonth.deleteMany({});
  });

  it("returns ok false when skugr not found", async () => {
    const result = await getSkugrSalesExcelUtil({
      skugrId: "507f1f77bcf86cd799439011",
      dateFrom: new Date("2026-08-01T00:00:00.000Z"),
      dateTo: new Date("2026-08-01T00:00:00.000Z"),
    });
    expect(result.ok).toBe(false);
  });

  it("returns excel buffer and filename for skugr with skus", async () => {
    const sku = await Sku.create({
      konkName: "util-gr",
      prodName: "pr",
      productId: "util-gr-1",
      title: "Item",
      url: "https://e.com/u",
    });
    const skugr = await Skugr.create({
      konkName: "util-gr",
      prodName: "pr",
      title: "Grp",
      url: "https://e.com/g",
      isSliced: true,
      skus: [sku._id],
    });
    await seedSkuSliceMonthDay("util-gr", new Date("2026-08-01T00:00:00.000Z"), {
      "util-gr-1": { stock: 10, price: 5 },
    });

    const result = await getSkugrSalesExcelUtil({
      skugrId: skugr._id.toString(),
      dateFrom: new Date("2026-08-01T00:00:00.000Z"),
      dateTo: new Date("2026-08-01T00:00:00.000Z"),
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(Buffer.isBuffer(result.buffer)).toBe(true);
    expect(result.buffer.length).toBeGreaterThan(0);
    expect(result.fileName).toContain("sku_sales_skugr_");
    expect(result.fileName.endsWith(".xlsx")).toBe(true);
  });

  it("sortBy=sales desc puts higher period sales first", async () => {
    const low = await Sku.create({
      konkName: "sort-gr",
      prodName: "pr",
      productId: "aaa-low",
      title: "Low",
      url: "https://e.com/low",
    });
    const high = await Sku.create({
      konkName: "sort-gr",
      prodName: "pr",
      productId: "zzz-high",
      title: "High",
      url: "https://e.com/high",
    });
    const skugr = await Skugr.create({
      konkName: "sort-gr",
      prodName: "pr",
      title: "Grp",
      url: "https://e.com/g",
      isSliced: true,
      skus: [low._id, high._id],
    });
    const warm = new Date("2026-08-01T00:00:00.000Z");
    const d1 = new Date("2026-08-02T00:00:00.000Z");
    const d2 = new Date("2026-08-03T00:00:00.000Z");
    await seedSkuSliceMonthDay("sort-gr", warm, {
      "aaa-low": { stock: 10, price: 1 },
      "zzz-high": { stock: 50, price: 1 },
    });
    await seedSkuSliceMonthDay("sort-gr", d1, {
      "aaa-low": { stock: 9, price: 1 },
      "zzz-high": { stock: 40, price: 1 },
    });
    await seedSkuSliceMonthDay("sort-gr", d2, {
      "aaa-low": { stock: 8, price: 1 },
      "zzz-high": { stock: 20, price: 1 },
    });

    const result = await getSkugrSalesExcelUtil({
      skugrId: skugr._id.toString(),
      dateFrom: d1,
      dateTo: d2,
      metrics: ["sales"],
      sortBy: "sales",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(result.buffer as unknown as ArrayBuffer);
    const ws = wb.getWorksheet("Продажі");
    expect(ws?.getRow(2).getCell(1).value).toBe("zzz-high");
    expect(ws?.getRow(3).getCell(1).value).toBe("aaa-low");
  });

  it("sortBy=title asc orders SKU blocks alphabetically", async () => {
    const beta = await Sku.create({
      konkName: "title-gr",
      prodName: "pr",
      productId: "id-b",
      title: "Beta",
      url: "https://e.com/b",
    });
    const alpha = await Sku.create({
      konkName: "title-gr",
      prodName: "pr",
      productId: "id-a",
      title: "Alpha",
      url: "https://e.com/a",
    });
    const skugr = await Skugr.create({
      konkName: "title-gr",
      prodName: "pr",
      title: "Grp",
      url: "https://e.com/g",
      isSliced: true,
      skus: [beta._id, alpha._id],
    });
    await seedSkuSliceMonthDay("title-gr", new Date("2026-08-01T00:00:00.000Z"), {
      "id-b": { stock: 3, price: 1 },
      "id-a": { stock: 3, price: 1 },
    });

    const result = await getSkugrSalesExcelUtil({
      skugrId: skugr._id.toString(),
      dateFrom: new Date("2026-08-01T00:00:00.000Z"),
      dateTo: new Date("2026-08-01T00:00:00.000Z"),
      metrics: ["sales"],
      sortBy: "title",
      sortOrder: "asc",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(result.buffer as unknown as ArrayBuffer);
    const ws = wb.getWorksheet("Продажі");
    expect(ws?.getRow(2).getCell(1).value).toBe("id-a");
    expect(ws?.getRow(3).getCell(1).value).toBe("id-b");
  });
});
