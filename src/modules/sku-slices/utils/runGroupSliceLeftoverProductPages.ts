import { isInvalidSliceStockResult } from "../../slices/utils/isInvalidSliceStockResult.js";
import { isFullMinusOneSliceStockResult } from "../../slices/utils/isInvalidSliceStockResult.js";
import { delayAfterSkuFetch } from "../../slices/utils/delayAfterSkuFetch.js";
import type { SkuSliceAbortReason } from "../../sku-reporting/constants/skuSliceRequestJitterMs.js";
import { createLogger } from "../../../logging/createLogger.js";
import { fetchSkuStockWithRetryUtil } from "./fetchSkuStockWithRetryUtil.js";
import { groupSliceAbortReasonFromError } from "./groupSliceAbortReason.js";
import type { KonkSkuSliceLean } from "./loadKonkSkusForSlice.js";
import { upsertDayPoint } from "./skuSliceMonthStore.js";

type SliceCounters = {
  count: number;
  invalid: number;
  errors: number;
};

/**
 * Второй круг group-среза: SKU не с листингов → страница товара.
 * Night пишет даже -1/-1. Compensation пишет только неполный -1/-1.
 */
export async function runGroupSliceLeftoverProductPages(args: {
  konkName: string;
  sliceDate: Date;
  leftovers: readonly KonkSkuSliceLean[];
  counters?: SliceCounters;
  writeMinusOne: boolean;
  onUpdated?: (productId: string) => void;
}): Promise<{ abortReason: SkuSliceAbortReason | null; refetched: number; updated: number }> {
  const { konkName, sliceDate, leftovers, counters, writeMinusOne, onUpdated } = args;
  const log = createLogger({ module: "sku-slices", konkName });
  let abortReason: SkuSliceAbortReason | null = null;
  let refetched = 0;
  let updated = 0;

  for (let i = 0; i < leftovers.length; i++) {
    const sku = leftovers[i]!;
    const productKey = (sku.productId ?? "").trim();
    const skuId = sku._id.toString();
    if (!productKey) {
      continue;
    }

    const startedAt = Date.now();
    try {
      const result = await fetchSkuStockWithRetryUtil(konkName, productKey, skuId);
      const point =
        result == null ? { stock: -1, price: -1 } : { stock: result.stock, price: result.price };
      refetched += 1;
      const fullMinus = isFullMinusOneSliceStockResult(point);
      if (writeMinusOne || !fullMinus) {
        await upsertDayPoint(konkName, productKey, sliceDate, point);
        updated += 1;
        onUpdated?.(productKey);
      }
      if (counters) {
        if (isInvalidSliceStockResult(point)) {
          counters.invalid += 1;
        } else {
          counters.count += 1;
        }
      }
    } catch (err) {
      const reason = groupSliceAbortReasonFromError(err);
      if (reason) {
        abortReason = reason;
        if (counters) {
          counters.errors += leftovers.length - i;
        }
        log.error(
          {
            productKey,
            err: err instanceof Error ? err.message : String(err),
            abortReason: reason,
          },
          "group slice leftover product page aborted",
        );
        break;
      }
      if (counters) {
        counters.errors += 1;
      }
      if (writeMinusOne) {
        await upsertDayPoint(konkName, productKey, sliceDate, { stock: -1, price: -1 });
        if (counters) {
          counters.invalid += 1;
        }
      }
      log.error(
        { productKey, err: err instanceof Error ? err.message : String(err) },
        "group slice leftover product page failed",
      );
    }

    if (i < leftovers.length - 1 && abortReason === null) {
      await delayAfterSkuFetch(konkName, startedAt);
    }
  }

  return { abortReason, refetched, updated };
}
