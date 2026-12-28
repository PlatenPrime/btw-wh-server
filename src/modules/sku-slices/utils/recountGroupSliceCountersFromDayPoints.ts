import { isInvalidSliceStockResult } from "../../slices/utils/isInvalidSliceStockResult.js";
import { loadDayPointsForProductIds } from "./skuSliceMonthStore.js";

type SliceCounters = {
  count: number;
  invalid: number;
  errors: number;
};

type SkuWithProductId = {
  productId?: string;
};

/**
 * Пересчёт filled/invalid по точкам дня каталога. Повторная запись того же SKU не раздувает stats.
 * `invalidBase` — уже посчитанные SKU без productId. Missing points при abort листинга идут в errors.
 */
export async function recountGroupSliceCountersFromDayPoints(args: {
  konkName: string;
  sliceDate: Date;
  catalog: readonly SkuWithProductId[];
  counters: SliceCounters;
  invalidBase: number;
  missingPointsAsErrors: boolean;
}): Promise<void> {
  const productIds = args.catalog.map((sku) => (sku.productId ?? "").trim()).filter(Boolean);
  const dayPoints = await loadDayPointsForProductIds(args.konkName, productIds, args.sliceDate);

  let filled = 0;
  let invalid = args.invalidBase;
  let missing = 0;
  const seen = new Set<string>();

  for (const sku of args.catalog) {
    const productKey = (sku.productId ?? "").trim();
    if (!productKey || seen.has(productKey)) {
      continue;
    }
    seen.add(productKey);
    const point = dayPoints[productKey];
    if (!point) {
      missing += 1;
      continue;
    }
    if (isInvalidSliceStockResult(point)) {
      invalid += 1;
    } else {
      filled += 1;
    }
  }

  args.counters.count = filled;
  args.counters.invalid = invalid;
  if (args.missingPointsAsErrors) {
    args.counters.errors += missing;
  }
}
