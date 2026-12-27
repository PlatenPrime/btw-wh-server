import { isOriginBlockedError } from "../../browser/utils/browserOriginBlockedError.js";
import { isPromUaRateLimitedError } from "../../browser/promua/promua-rate-limited-error/promUaRateLimitedError.js";
import type { SkuSliceAbortReason } from "../../sku-reporting/constants/skuSliceRequestJitterMs.js";

export function groupSliceAbortReasonFromError(err: unknown): SkuSliceAbortReason | null {
  if (isPromUaRateLimitedError(err)) {
    return "rate_limited";
  }
  if (isOriginBlockedError(err)) {
    return "origin_blocked";
  }
  const e = err as Error & { code?: string };
  if (e.code === "UNSUPPORTED_KONK") {
    return "unsupported";
  }
  return null;
}
