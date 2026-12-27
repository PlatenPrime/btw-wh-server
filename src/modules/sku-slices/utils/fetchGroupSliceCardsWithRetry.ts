import { fetchGroupSliceCardsByKonkName } from "../../browser/group-slices/fetchGroupSliceCardsByKonkName.js";
import type { GroupSliceCard } from "../../browser/group-slices/types.js";
import { createLogger } from "../../../logging/createLogger.js";
import { delay } from "../../../utils/delay.js";
import { GROUP_SLICE_FETCH_RETRY_DELAYS_MS } from "./groupSliceFetchRetry.js";

/**
 * Листинг группы с ретраями. После последней неудачи пробрасывает исходную ошибку.
 */
export async function fetchGroupSliceCardsWithRetry(
  konkName: string,
  groupUrl: string,
): Promise<GroupSliceCard[]> {
  const log = createLogger({ module: "sku-slices", konkName });
  let lastError: unknown = null;

  for (let attempt = 1; attempt <= GROUP_SLICE_FETCH_RETRY_DELAYS_MS.length; attempt++) {
    try {
      return await fetchGroupSliceCardsByKonkName(konkName, { groupUrl });
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      log.warn(
        {
          groupUrl,
          attempt,
          maxAttempts: GROUP_SLICE_FETCH_RETRY_DELAYS_MS.length,
          err: msg,
        },
        "group slice listing fetch attempt failed",
      );
      if (attempt < GROUP_SLICE_FETCH_RETRY_DELAYS_MS.length) {
        await delay(GROUP_SLICE_FETCH_RETRY_DELAYS_MS[attempt - 1]!);
      }
    }
  }

  throw lastError ?? new Error("Unknown error in fetchGroupSliceCardsWithRetry");
}
