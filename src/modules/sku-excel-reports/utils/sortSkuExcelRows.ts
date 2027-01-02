export type SkuExcelSortOrder = "asc" | "desc";

type SkuExcelSortableRow = {
  title: string;
  productId: string;
};

function directionMultiplier(sortOrder: SkuExcelSortOrder): number {
  return sortOrder === "asc" ? 1 : -1;
}

export function resolveSkuExcelSortOrder(sortOrder?: SkuExcelSortOrder): SkuExcelSortOrder {
  return sortOrder === "asc" ? "asc" : "desc";
}

export function sortSkuExcelRowsByScore<T extends SkuExcelSortableRow>(
  rows: readonly T[],
  scoreOf: (row: T) => number,
  sortOrder: SkuExcelSortOrder = "desc",
): T[] {
  const scored = rows.map((row) => ({ row, score: scoreOf(row) }));
  const dir = directionMultiplier(sortOrder);
  scored.sort((a, b) => {
    if (a.score !== b.score) return dir * (a.score - b.score);
    return a.row.productId.localeCompare(b.row.productId);
  });
  return scored.map((item) => item.row);
}

export function sortSkuExcelRowsByTitle<T extends SkuExcelSortableRow>(
  rows: readonly T[],
  sortOrder: SkuExcelSortOrder = "desc",
): T[] {
  const copy = [...rows];
  const dir = directionMultiplier(sortOrder);
  copy.sort((a, b) => {
    const byTitle = a.title.localeCompare(b.title);
    if (byTitle !== 0) return dir * byTitle;
    return a.productId.localeCompare(b.productId);
  });
  return copy;
}
