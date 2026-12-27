import { Sku } from "../../../../skus/models/Sku.js";
import type { ISkuSliceDataItem } from "../../../models/skuSliceTypes.js";
import { enumerateSliceDates } from "../../../../slices/utils/enumerateSliceDates.js";
import { toSliceDate } from "../../../../../utils/sliceDate.js";
import type { PatchSkuSliceByDateRangeInput } from "../schemas/patchSkuSliceByDateSchema.js";
import {
  materializeSkuSliceSalesDateRange,
  sliceDatePlusDays,
} from "../../../../sku-reporting/utils/materializeSkuSliceSalesUtil.js";
import { getDayPoint, upsertDayPoint } from "../../../utils/skuSliceMonthStore.js";
import { throwIfAborted } from "../../../../apitasks/kinds/apiTaskRunTypes.js";
import type { PatchSkuSliceByDateOptions } from "./patchSkuSliceByDateUtil.js";
import { throwIfInactiveCompetitor } from "../../../../slices/utils/inactiveCompetitorError.js";

export type PatchSkuSliceByDateRangeDayResult = {
  date: Date;
  previous: ISkuSliceDataItem | null;
  created: boolean;
};

export type PatchSkuSliceByDateRangeResult = {
  productId: string;
  stock: number;
  price: number;
  dateFrom: Date;
  dateTo: Date;
  updatedCount: number;
  days: PatchSkuSliceByDateRangeDayResult[];
};

/**
 * Пишет одинаковые stock/price SKU на каждый день диапазона (включительно) в months.
 */
export async function patchSkuSliceByDateRangeUtil(
  input: PatchSkuSliceByDateRangeInput,
  options?: PatchSkuSliceByDateOptions,
): Promise<PatchSkuSliceByDateRangeResult | null> {
  throwIfAborted(options?.signal);

  const sku = await Sku.findById(input.skuId).select("konkName productId").lean();
  if (!sku) return null;
  throwIfInactiveCompetitor(sku.konkName);

  const productId = sku.productId?.trim();
  if (!productId) return null;

  const dateFrom = toSliceDate(input.dateFrom);
  const dateTo = toSliceDate(input.dateTo);
  const dates = enumerateSliceDates(dateFrom, dateTo);
  const nextItem: ISkuSliceDataItem = {
    stock: input.stock,
    price: input.price,
  };

  const days: PatchSkuSliceByDateRangeDayResult[] = [];
  const total = dates.length + 1;

  for (let i = 0; i < dates.length; i++) {
    throwIfAborted(options?.signal);
    const sliceDate = dates[i]!;
    const previous = await getDayPoint(sku.konkName, productId, sliceDate);
    const created = previous == null;
    await upsertDayPoint(sku.konkName, productId, sliceDate, nextItem);
    days.push({ date: sliceDate, previous, created });
    options?.onProgress?.(i + 1, total, productId);
  }

  throwIfAborted(options?.signal);
  await materializeSkuSliceSalesDateRange({
    konkName: sku.konkName,
    fromDate: dateFrom,
    toDate: sliceDatePlusDays(dateTo, 1),
    productIds: [productId],
    apply: true,
  });
  options?.onProgress?.(total, total, "rematerialize");

  return {
    productId,
    stock: nextItem.stock,
    price: nextItem.price,
    dateFrom,
    dateTo,
    updatedCount: days.length,
    days,
  };
}
