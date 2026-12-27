import { delay } from "../../../utils/delay.js";
import { jitterMs } from "../../../utils/jitterMs.js";
import { resolveScrapeRequestJitter } from "./competitorScrapeThrottle.js";

/**
 * Pause before the next SKU scrape.
 * `startedAt` kept for call-site compatibility with previous Prom pace.
 */
export async function delayAfterSkuFetch(konkName: string, _startedAt: number): Promise<void> {
  const { minMs, maxMs } = resolveScrapeRequestJitter(konkName, "skuSlice");
  await delay(jitterMs(minMs, maxMs));
}
