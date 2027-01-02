import type { SkuSliceExcelSkuRow } from "../../../../sku-reporting/utils/buildSkuSliceExcel.js";
import type { ISkuSliceDataItem } from "../../../../sku-slices/models/skuSliceTypes.js";
import {
  resolveSkuExcelSortOrder,
  sortSkuExcelRowsByScore,
  sortSkuExcelRowsByTitle,
} from "../../../utils/sortSkuExcelRows.js";
import type { GetSkugrSliceExcelInput } from "../schemas/getSkugrSliceExcelSchema.js";
import { lastPeriodCoalescedStock } from "./lastPeriodCoalescedStock.js";

type SliceLookup = (
  konkName: string,
  productId: string,
  sliceDate: Date,
) => ISkuSliceDataItem | null | undefined;

export function orderSkugrSliceExcelRows(
  rows: SkuSliceExcelSkuRow[],
  input: Pick<GetSkugrSliceExcelInput, "sortBy" | "sortOrder">,
  dateFrom: Date,
  dateTo: Date,
  lookup: SliceLookup,
): SkuSliceExcelSkuRow[] {
  if (!input.sortBy) return rows;
  const sortOrder = resolveSkuExcelSortOrder(input.sortOrder);
  if (input.sortBy === "title") {
    return sortSkuExcelRowsByTitle(rows, sortOrder);
  }
  return sortSkuExcelRowsByScore(
    rows,
    (row) => lastPeriodCoalescedStock(row, dateFrom, dateTo, lookup),
    sortOrder,
  );
}
