import { delay } from "../../../../utils/delay.js";
import { jitterMs } from "../../../../utils/jitterMs.js";
import {
  PROMUA_MAX_SKU_CYCLE_MS,
  PROMUA_MIN_SKU_CYCLE_MS,
} from "../../../slices/config/promUaScrapeThrottle.js";

function resolveCycleMs(cycleValue: number): number {
  if (!Number.isFinite(cycleValue)) {
    return PROMUA_MIN_SKU_CYCLE_MS;
  }
  return Math.min(
    PROMUA_MAX_SKU_CYCLE_MS,
    Math.max(PROMUA_MIN_SKU_CYCLE_MS, Math.trunc(cycleValue)),
  );
}

/**
 * Pause so one Prom SKU cycle lands in the 4500–6000 ms jitter corridor (~700/hour).
 * If the scrape already took ≥ the drawn cycle, extra pause is 0.
 */
export function resolvePromUaSkuPauseMs(
  elapsedMs: number,
  cycleMs: number = jitterMs(PROMUA_MIN_SKU_CYCLE_MS, PROMUA_MAX_SKU_CYCLE_MS),
): number {
  const elapsed = Number.isFinite(elapsedMs) ? Math.max(0, elapsedMs) : 0;
  return Math.max(0, resolveCycleMs(cycleMs) - elapsed);
}

export async function pacePromUaSku(startedAt: number, now: number = Date.now()): Promise<void> {
  const pauseMs = resolvePromUaSkuPauseMs(now - startedAt);
  if (pauseMs > 0) {
    await delay(pauseMs);
  }
}
