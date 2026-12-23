import { delay } from "../../../utils/delay.js";
import { jitterMs } from "../../../utils/jitterMs.js";
import { isPromUaIdleSliceKonk } from "../../browser/promua/promuaIdleMode.js";
import { pacePromUaSku } from "../../browser/promua/promua-sku-pace/promUaSkuPace.js";
import { isPromUaCompanySiteKonk } from "../config/promUaCompanySiteKonks.js";
import { resolveScrapeRequestJitter } from "./competitorScrapeThrottle.js";

/**
 * Pause before the next SKU scrape.
 * Prom company site: adaptive ~700 SKU/hour cycle.
 * Idle Prom: no scrape pause.
 * Others: skuSlice request jitter from scrape profiles.
 */
export async function delayAfterSkuFetch(konkName: string, startedAt: number): Promise<void> {
  if (isPromUaIdleSliceKonk(konkName)) {
    return;
  }
  if (isPromUaCompanySiteKonk(konkName)) {
    await pacePromUaSku(startedAt);
    return;
  }
  const { minMs, maxMs } = resolveScrapeRequestJitter(konkName, "skuSlice");
  await delay(jitterMs(minMs, maxMs));
}
