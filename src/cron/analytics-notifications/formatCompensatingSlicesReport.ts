export type CompensatingSlicesReportStats = {
  sku: { refetched: number; updated: number };
  sliceDateLabel: string;
  pass?: string;
};

export function formatCompensatingSlicesReport(stats: CompensatingSlicesReportStats): string {
  const passSuffix = stats.pass ? ` ${stats.pass}` : "";
  return [
    `📊 Compensating slices${passSuffix} — завершено (${stats.sliceDateLabel})`,
    `SKU: refetched=${stats.sku.refetched}, updated=${stats.sku.updated}`,
  ].join("\n");
}
