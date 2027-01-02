import {
  resolveSkuExcelSortOrder,
  type SkuExcelSortOrder,
} from "../../../sku-excel-reports/utils/sortSkuExcelRows.js";

export type SkugrSkuShareSortBy = "sales" | "revenue" | "title";

export function sortSkugrSkuSalesRows<
  T extends { title: string; productId: string; salesPcs: number; salesUah: number },
>(rows: readonly T[], sortBy?: SkugrSkuShareSortBy, sortOrder?: SkuExcelSortOrder): T[] {
  const copy = [...rows];
  if (!sortBy) return copy;

  const order = resolveSkuExcelSortOrder(sortOrder);
  const dir = order === "asc" ? 1 : -1;

  copy.sort((a, b) => {
    if (sortBy === "title") {
      const byTitle = a.title.localeCompare(b.title);
      if (byTitle !== 0) return dir * byTitle;
      return a.productId.localeCompare(b.productId);
    }
    const scoreA = sortBy === "sales" ? a.salesPcs : a.salesUah;
    const scoreB = sortBy === "sales" ? b.salesPcs : b.salesUah;
    if (scoreA !== scoreB) return dir * (scoreA - scoreB);
    return a.productId.localeCompare(b.productId);
  });
  return copy;
}
