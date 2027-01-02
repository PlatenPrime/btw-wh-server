import {
  computeSkuSalesPeriodMetrics,
  type SkuSalesExcelSkuRow,
} from "../../get-sku-sales-excel/utils/buildSkuSalesExcel.js";
import { sortSkuSalesExcelRowsByScore } from "../../get-sku-sales-excel/utils/sortSkuSalesExcelRowsByScore.js";
import {
  resolveSkuExcelSortOrder,
  sortSkuExcelRowsByTitle,
} from "../../../utils/sortSkuExcelRows.js";
import type { ISkuSliceDataItem } from "../../../../sku-slices/models/skuSliceTypes.js";
import type { GetSkugrSalesExcelInput } from "../schemas/getSkugrSalesExcelSchema.js";

type SliceLookup = (
  konkName: string,
  productId: string,
  sliceDate: Date,
) => ISkuSliceDataItem | null | undefined;

export function orderSkugrSalesExcelRows(
  rows: SkuSalesExcelSkuRow[],
  input: Pick<GetSkugrSalesExcelInput, "sortBy" | "sortOrder">,
  dateFrom: Date,
  dateTo: Date,
  lookup: SliceLookup,
  recountDays: ReadonlySet<string>,
): SkuSalesExcelSkuRow[] {
  if (!input.sortBy) return rows;
  const sortOrder = resolveSkuExcelSortOrder(input.sortOrder);
  if (input.sortBy === "title") {
    return sortSkuExcelRowsByTitle(rows, sortOrder);
  }

  const metric = input.sortBy;
  const scoreByProductId = new Map<string, number>();
  for (const row of rows) {
    const computed = computeSkuSalesPeriodMetrics(row, dateFrom, dateTo, lookup, recountDays);
    scoreByProductId.set(
      row.productId,
      metric === "sales" ? computed.totalSales : computed.totalRevenue,
    );
  }
  return sortSkuSalesExcelRowsByScore(
    rows,
    (row) => scoreByProductId.get(row.productId) ?? 0,
    sortOrder,
  );
}
