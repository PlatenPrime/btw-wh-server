import {
  getSkuStockDataUtil,
  UNSUPPORTED_KONK_CODE,
} from "../../skus/utils/getSkuStockDataUtil.js";
import { isOriginBlockedError } from "../../browser/utils/browserOriginBlockedError.js";
import { isPromUaRateLimitedError } from "../../browser/promua/promua-rate-limited-error/promUaRateLimitedError.js";
import { createLogger } from "../../../logging/createLogger.js";
import { delay } from "../../../utils/delay.js";
import { GROUP_SLICE_FETCH_RETRY_DELAYS_MS } from "./groupSliceFetchRetry.js";

function isAbortFetchError(err: unknown): boolean {
  const e = err as Error & { code?: string };
  return (
    e.code === UNSUPPORTED_KONK_CODE || isOriginBlockedError(err) || isPromUaRateLimitedError(err)
  );
}

/**
 * Live stock SKU с ретраями. Abort-ошибки пробрасывает без повторов.
 */
export async function fetchSkuStockWithRetryUtil(
  konkName: string,
  productKey: string,
  skuId: string,
) {
  const log = createLogger({ module: "sku-slices", konkName });
  let lastError: unknown = null;

  for (let attempt = 1; attempt <= GROUP_SLICE_FETCH_RETRY_DELAYS_MS.length; attempt++) {
    try {
      return await getSkuStockDataUtil(skuId);
    } catch (err) {
      if (isAbortFetchError(err)) {
        throw err;
      }
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      log.warn(
        {
          productKey,
          attempt,
          maxAttempts: GROUP_SLICE_FETCH_RETRY_DELAYS_MS.length,
          err: msg,
        },
        "sku stock fetch attempt failed",
      );
      if (attempt < GROUP_SLICE_FETCH_RETRY_DELAYS_MS.length) {
        await delay(GROUP_SLICE_FETCH_RETRY_DELAYS_MS[attempt - 1]!);
      }
    }
  }

  throw lastError ?? new Error("Unknown error in fetchSkuStockWithRetryUtil");
}
