import {
  sortSkuExcelRowsByScore,
  type SkuExcelSortOrder,
} from "../../../utils/sortSkuExcelRows.js";
import type { SkuSalesExcelSkuRow } from "./buildSkuSalesExcel.js";

export function sortSkuSalesExcelRowsByScore(
  rows: SkuSalesExcelSkuRow[],
  scoreOf: (row: SkuSalesExcelSkuRow) => number,
  sortOrder: SkuExcelSortOrder = "desc",
): SkuSalesExcelSkuRow[] {
  return sortSkuExcelRowsByScore(rows, scoreOf, sortOrder);
}
