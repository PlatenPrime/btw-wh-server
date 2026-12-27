import { Sku } from "../../../../skus/models/Sku.js";
import type { ISkuSliceDataItem } from "../../../models/skuSliceTypes.js";
import { enumerateSliceDates } from "../../../../slices/utils/enumerateSliceDates.js";
import { toSliceDate } from "../../../../../utils/sliceDate.js";
import type { PatchSkuSliceByDatePeriodsInput } from "../schemas/patchSkuSliceByDateSchema.js";
import type { PatchSkuSliceByDateRangeDayResult } from "./patchSkuSliceByDateRangeUtil.js";
import {
  materializeSkuSliceSalesDateRange,
  sliceDatePlusDays,
} from "../../../../sku-reporting/utils/materializeSkuSliceSalesUtil.js";
import { getDayPoint, upsertDayPoint } from "../../../utils/skuSliceMonthStore.js";
import { throwIfAborted } from "../../../../apitasks/kinds/apiTaskRunTypes.js";
import type { PatchSkuSliceByDateOptions } from "./patchSkuSliceByDateUtil.js";
import { throwIfInactiveCompetitor } from "../../../../slices/utils/inactiveCompetitorError.js";

export type PatchSkuSliceByDatePeriodsResult = {
  productId: string;
  stock: number;
  price: number;
  periods: Array<{ dateFrom: Date; dateTo: Date }>;
  updatedCount: number;
  days: PatchSkuSliceByDateRangeDayResult[];
};

/**
 * Пишет одинаковые stock/price SKU на каждый уникальный день из массива периодов в months.
 */
export async function patchSkuSliceByDatePeriodsUtil(
  input: PatchSkuSliceByDatePeriodsInput,
  options?: PatchSkuSliceByDateOptions,
): Promise<PatchSkuSliceByDatePeriodsResult | null> {
  throwIfAborted(options?.signal);

  const sku = await Sku.findById(input.skuId).select("konkName productId").lean();
  if (!sku) return null;
  throwIfInactiveCompetitor(sku.konkName);

  const productId = sku.productId?.trim();
  if (!productId) return null;

  const periods = input.periods.map((p) => ({
    dateFrom: toSliceDate(p.dateFrom),
    dateTo: toSliceDate(p.dateTo),
  }));

  const uniqueByTime = new Map<number, Date>();
  for (const period of periods) {
    for (const day of enumerateSliceDates(period.dateFrom, period.dateTo)) {
      uniqueByTime.set(day.getTime(), day);
    }
  }
  const dates = [...uniqueByTime.values()].sort((a, b) => a.getTime() - b.getTime());

  const nextItem: ISkuSliceDataItem = {
    stock: input.stock,
    price: input.price,
  };

  const days: PatchSkuSliceByDateRangeDayResult[] = [];
  const total = Math.max(dates.length, 1) + (dates.length > 0 ? 1 : 0);

  for (let i = 0; i < dates.length; i++) {
    throwIfAborted(options?.signal);
    const sliceDate = dates[i]!;
    const previous = await getDayPoint(sku.konkName, productId, sliceDate);
    const created = previous == null;
    await upsertDayPoint(sku.konkName, productId, sliceDate, nextItem);
    days.push({ date: sliceDate, previous, created });
    options?.onProgress?.(i + 1, total, productId);
  }

  if (dates.length > 0) {
    throwIfAborted(options?.signal);
    const first = dates[0]!;
    const last = dates[dates.length - 1]!;
    await materializeSkuSliceSalesDateRange({
      konkName: sku.konkName,
      fromDate: first,
      toDate: sliceDatePlusDays(last, 1),
      productIds: [productId],
      apply: true,
    });
    options?.onProgress?.(total, total, "rematerialize");
  } else {
    options?.onProgress?.(1, 1, productId);
  }

  return {
    productId,
    stock: nextItem.stock,
    price: nextItem.price,
    periods,
    updatedCount: days.length,
    days,
  };
}
