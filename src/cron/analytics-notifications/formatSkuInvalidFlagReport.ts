export type SkuInvalidFlagReportStats = {
  updated: number;
  konkCount: number;
  fillFixedDays?: number;
  fillFixedMonths?: number;
};

export function formatSkuInvalidFlagReport(stats: SkuInvalidFlagReportStats): string {
  const lines = [
    "📊 Sku invalid flag sync — завершено",
    `Оновлено SKU: ${stats.updated}, конкурентів: ${stats.konkCount}`,
  ];
  if (stats.fillFixedDays != null || stats.fillFixedMonths != null) {
    lines.push(
      `Fill holes: днів ${stats.fillFixedDays ?? 0}, місячних docs ${stats.fillFixedMonths ?? 0}`,
    );
  }
  return lines.join("\n");
}
