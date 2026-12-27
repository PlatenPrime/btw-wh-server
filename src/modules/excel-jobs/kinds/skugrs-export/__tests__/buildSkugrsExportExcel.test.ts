import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import {
  SKUGRS_EXPORT_HEADERS,
  SKUGRS_EXPORT_SHEET_NAME,
  buildSkugrsExportExcel,
  skugrsExportFileName,
} from "../buildSkugrsExportExcel.js";

async function loadSheet(buffer: Buffer): Promise<ExcelJS.Worksheet> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as unknown as Parameters<typeof workbook.xlsx.load>[0]);
  const sheet = workbook.getWorksheet(SKUGRS_EXPORT_SHEET_NAME);
  if (!sheet) throw new Error("missing sheet");
  return sheet;
}

describe("buildSkugrsExportExcel", () => {
  it("writes headers and a data row", async () => {
    const now = new Date("2026-12-27T10:00:00.000Z");
    const { buffer, fileName } = await buildSkugrsExportExcel(
      [
        {
          title: "Gemar 12",
          konkTitle: "Air Shop",
          prodTitle: "Gemar",
          url: "https://air.example/gemar",
          skuCount: 4,
        },
      ],
      now,
    );

    expect(fileName).toBe(skugrsExportFileName(now));
    const sheet = await loadSheet(buffer);
    SKUGRS_EXPORT_HEADERS.forEach((label, i) => {
      expect(sheet.getRow(1).getCell(i + 1).value).toBe(label);
    });
    expect(sheet.getRow(2).getCell(1).value).toBe("Gemar 12");
    expect(sheet.getRow(2).getCell(2).value).toBe("Air Shop");
    expect(sheet.getRow(2).getCell(3).value).toBe("Gemar");
    expect(sheet.getRow(2).getCell(4).value).toBe("https://air.example/gemar");
    expect(sheet.getRow(2).getCell(5).value).toBe(4);
  });

  it("writes header only when rows are empty", async () => {
    const { buffer } = await buildSkugrsExportExcel([]);
    const sheet = await loadSheet(buffer);
    expect(sheet.getRow(1).getCell(1).value).toBe("Назва");
    expect(sheet.getRow(2).getCell(1).value ?? null).toBeNull();
  });
});
