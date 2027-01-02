import { enumerateSliceDates } from "../../../../slices/utils/enumerateSliceDates.js";
import {
  coalesceSkuSliceItemsAlongDates,
  sliceDateMinusDays,
} from "../../../../sku-reporting/utils/coalesceSkuSliceItemsForReporting.js";
import type { ISkuSliceDataItem } from "../../../../sku-slices/models/skuSliceTypes.js";

/**
 * Остаток последнего дня периода после того же coalesce, что в stock Excel.
 */
export function lastPeriodCoalescedStock(
  sku: { konkName: string; productId: string },
  dateFrom: Date,
  dateTo: Date,
  getItem: (
    konkName: string,
    productId: string,
    sliceDate: Date,
  ) => ISkuSliceDataItem | null | undefined,
): number {
  const datesReport = enumerateSliceDates(dateFrom, dateTo);
  const warmStart = sliceDateMinusDays(dateFrom, 1);
  const datesFull =
    warmStart.getTime() < dateFrom.getTime() ? [warmStart, ...datesReport] : datesReport;
  const coalesced = coalesceSkuSliceItemsAlongDates(datesFull, (d) =>
    getItem(sku.konkName, sku.productId, d),
  );
  const last = coalesced[coalesced.length - 1]?.stock;
  return typeof last === "number" && Number.isFinite(last) ? last : 0;
}
