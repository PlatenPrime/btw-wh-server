import ExcelJS from "exceljs";
import { fitColumnWidths } from "../../../../lib/excel/fitColumnWidths.js";
import { applyDataRowStyle, applyHeaderStyle } from "../../../../lib/excel/worksheetStyles.js";
import { toSliceDate } from "../../../../utils/sliceDate.js";

export const SKUGRS_EXPORT_SHEET_NAME = "Skugrs";

export const SKUGRS_EXPORT_HEADERS = [
  "Назва",
  "Конкурент",
  "Виробник",
  "Посилання",
  "Кількість товарів",
] as const;

export type SkugrsExportExcelRow = {
  title: string;
  konkTitle: string;
  prodTitle: string;
  url: string;
  skuCount: number;
};

export function skugrsExportFileName(now: Date = new Date()): string {
  return `skugrs-${toSliceDate(now).toISOString().slice(0, 10)}.xlsx`;
}

export async function buildSkugrsExportExcel(
  rows: SkugrsExportExcelRow[],
  now: Date = new Date(),
): Promise<{ buffer: Buffer; fileName: string }> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(SKUGRS_EXPORT_SHEET_NAME);
  const columnCount = SKUGRS_EXPORT_HEADERS.length;

  const headerRow = sheet.getRow(1);
  SKUGRS_EXPORT_HEADERS.forEach((label, i) => {
    headerRow.getCell(i + 1).value = label;
  });
  applyHeaderStyle(sheet, columnCount);

  for (let r = 0; r < rows.length; r++) {
    const row = rows[r]!;
    const excelRow = sheet.getRow(r + 2);
    excelRow.getCell(1).value = row.title;
    excelRow.getCell(2).value = row.konkTitle;
    excelRow.getCell(3).value = row.prodTitle;
    excelRow.getCell(4).value = row.url;
    excelRow.getCell(5).value = row.skuCount;
    applyDataRowStyle(sheet, r + 2, columnCount);
  }

  fitColumnWidths(sheet, { columnCount });

  const buf = await workbook.xlsx.writeBuffer();
  return {
    buffer: Buffer.from(buf),
    fileName: skugrsExportFileName(now),
  };
}
