import { delay } from "../../../utils/delay.js";
import { resolveInterUnitDelayMs } from "../../slices/utils/competitorScrapeThrottle.js";

/**
 * Пауза между товарными группами group-среза. На последней группе не вызывается.
 */
export async function delayBetweenGroupSliceUnits(konkName: string): Promise<void> {
  const ms = resolveInterUnitDelayMs(konkName, "groupSlicePage");
  if (ms != null && ms > 0) {
    await delay(ms);
  }
}
