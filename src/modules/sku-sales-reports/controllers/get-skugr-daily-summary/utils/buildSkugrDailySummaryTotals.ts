export type SkugrDailySummaryTotalsDay = {
  stock: number;
  sales: number;
  revenue: number;
};

export type SkugrDailySummaryTotals = {
  sales: number;
  revenue: number;
  stockChange: number;
};

export function buildSkugrDailySummaryTotals(
  days: readonly SkugrDailySummaryTotalsDay[],
): SkugrDailySummaryTotals {
  if (days.length === 0) {
    return { sales: 0, revenue: 0, stockChange: 0 };
  }

  let sales = 0;
  let revenue = 0;
  for (const day of days) {
    sales += day.sales;
    revenue += day.revenue;
  }

  const first = days[0]!;
  const last = days[days.length - 1]!;
  return {
    sales,
    revenue: Math.round(revenue * 100) / 100,
    stockChange: last.stock - first.stock,
  };
}
