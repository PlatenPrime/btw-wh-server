import { delay } from "../../../../utils/delay.js";
import { jitterMs } from "../../../../utils/jitterMs.js";
import {
  PROMUA_SKU_PACE_JITTER_MAX_MS,
  PROMUA_SKU_PACE_JITTER_MIN_MS,
  PROMUA_TARGET_SKU_CYCLE_MS,
} from "../../../slices/config/promUaScrapeThrottle.js";

/**
 * Pause so one Prom SKU cycle aims at ~900/hour.
 * If the scrape already took ≥ target cycle, extra pause is 0.
 */
export function resolvePromUaSkuPauseMs(
  elapsedMs: number,
  jitterValue: number = jitterMs(PROMUA_SKU_PACE_JITTER_MIN_MS, PROMUA_SKU_PACE_JITTER_MAX_MS),
): number {
  const elapsed = Number.isFinite(elapsedMs) ? Math.max(0, elapsedMs) : 0;
  const remaining = Math.max(0, PROMUA_TARGET_SKU_CYCLE_MS - elapsed);
  if (remaining === 0) {
    return 0;
  }
  const jitter = Number.isFinite(jitterValue)
    ? Math.min(
        PROMUA_SKU_PACE_JITTER_MAX_MS,
        Math.max(PROMUA_SKU_PACE_JITTER_MIN_MS, Math.trunc(jitterValue)),
      )
    : PROMUA_SKU_PACE_JITTER_MIN_MS;
  return remaining + jitter;
}

export async function pacePromUaSku(startedAt: number, now: number = Date.now()): Promise<void> {
  const pauseMs = resolvePromUaSkuPauseMs(now - startedAt);
  if (pauseMs > 0) {
    await delay(pauseMs);
  }
}
