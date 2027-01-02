import { toSliceDate } from "../../../../../utils/sliceDate.js";
import { aggregateDailySkuSliceMetricsForSkus } from "../../../../sku-reporting/utils/aggregateDailySkuSliceMetricsForSkus.js";
import { loadSkugrWithOrderedSkus } from "../../../../sku-reporting/utils/skugrReporting.js";
import type { GetSkugrDailySummaryInput } from "../schemas/getSkugrDailySummarySchema.js";
import {
  buildSkugrDailySummaryTotals,
  type SkugrDailySummaryTotals,
} from "./buildSkugrDailySummaryTotals.js";

export type SkugrDailySummaryItem = {
  date: string;
  stock: number;
  sales: number;
  revenue: number;
};

export type GetSkugrDailySummaryResult =
  { ok: true; data: SkugrDailySummaryItem[]; totals: SkugrDailySummaryTotals } | { ok: false };

export async function getSkugrDailySummaryUtil(
  input: GetSkugrDailySummaryInput,
): Promise<GetSkugrDailySummaryResult> {
  const loaded = await loadSkugrWithOrderedSkus(input.skugrId);
  if (!loaded) return { ok: false };
  const { skus } = loaded;
  if (skus.length === 0) return { ok: false };

  const dateFrom = toSliceDate(input.dateFrom);
  const dateTo = toSliceDate(input.dateTo);

  const metrics = await aggregateDailySkuSliceMetricsForSkus(
    skus.map((s) => ({ konkName: s.konkName, productId: s.productId })),
    dateFrom,
    dateTo,
  );
  if (!metrics.ok) return { ok: false };

  return {
    ok: true,
    data: metrics.data,
    totals: buildSkugrDailySummaryTotals(metrics.data),
  };
}
