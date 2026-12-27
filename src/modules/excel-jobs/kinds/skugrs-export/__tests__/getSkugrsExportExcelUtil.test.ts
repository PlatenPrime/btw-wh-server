import ExcelJS from "exceljs";
import { beforeEach, describe, expect, it } from "vitest";
import { Konk } from "../../../../konks/models/Konk.js";
import { Prod } from "../../../../prods/models/Prod.js";
import { Skugr } from "../../../../skugrs/models/Skugr.js";
import { Sku } from "../../../../skus/models/Sku.js";
import { SKUGRS_EXPORT_SHEET_NAME } from "../buildSkugrsExportExcel.js";
import { getSkugrsExportExcelUtil, skugrSkuCount } from "../getSkugrsExportExcelUtil.js";

async function loadSheet(buffer: Buffer): Promise<ExcelJS.Worksheet> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as unknown as Parameters<typeof workbook.xlsx.load>[0]);
  const sheet = workbook.getWorksheet(SKUGRS_EXPORT_SHEET_NAME);
  if (!sheet) throw new Error("missing sheet");
  return sheet;
}

describe("skugrSkuCount", () => {
  it("counts array length", () => {
    expect(skugrSkuCount(["a", "b"])).toBe(2);
  });

  it("returns 0 for non-array", () => {
    expect(skugrSkuCount(undefined)).toBe(0);
  });
});

describe("getSkugrsExportExcelUtil", () => {
  beforeEach(async () => {
    await Skugr.deleteMany({});
    await Sku.deleteMany({});
    await Konk.deleteMany({});
    await Prod.deleteMany({});
  });

  it("exports titles, url and sku count", async () => {
    await Konk.create({
      name: "air",
      title: "Air Shop",
      url: "https://air.example",
      imageUrl: "https://air.example/i.png",
    });
    await Prod.create({
      name: "gemar",
      title: "Gemar UA",
      imageUrl: "https://gemar.example/i.png",
    });
    const sku = await Sku.create({
      konkName: "air",
      prodName: "gemar",
      productId: "air-1",
      title: "Item",
      url: "https://air.example/item",
    });
    await Skugr.create({
      konkName: "air",
      prodName: "gemar",
      title: "Gemar 12",
      url: "https://air.example/gemar",
      pageUrl: "https://air.example/page",
      skus: [sku._id],
    });

    const { buffer } = await getSkugrsExportExcelUtil();
    const sheet = await loadSheet(buffer);
    expect(sheet.getRow(2).getCell(1).value).toBe("Gemar 12");
    expect(sheet.getRow(2).getCell(2).value).toBe("Air Shop");
    expect(sheet.getRow(2).getCell(3).value).toBe("Gemar UA");
    expect(sheet.getRow(2).getCell(4).value).toBe("https://air.example/gemar");
    expect(sheet.getRow(2).getCell(5).value).toBe(1);
  });

  it("uses empty konk title and prodName fallback when catalogs miss", async () => {
    await Skugr.create({
      konkName: "ghost",
      prodName: "unknown-prod",
      title: "Orphan",
      url: "https://ghost.example/g",
      skus: [],
    });

    const { buffer } = await getSkugrsExportExcelUtil();
    const sheet = await loadSheet(buffer);
    expect(sheet.getRow(2).getCell(2).value ?? "").toBe("");
    expect(sheet.getRow(2).getCell(3).value).toBe("unknown-prod");
    expect(sheet.getRow(2).getCell(5).value).toBe(0);
  });

  it("returns header-only workbook when there are no groups", async () => {
    const { buffer, fileName } = await getSkugrsExportExcelUtil();
    expect(fileName).toMatch(/^skugrs-\d{4}-\d{2}-\d{2}\.xlsx$/);
    const sheet = await loadSheet(buffer);
    expect(sheet.getRow(1).getCell(1).value).toBe("Назва");
    expect(sheet.getRow(2).getCell(1).value ?? null).toBeNull();
  });
});
