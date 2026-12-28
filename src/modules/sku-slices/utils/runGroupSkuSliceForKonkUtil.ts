import { createLogger } from "../../../logging/createLogger.js";
import type { SkuSliceAbortReason } from "../../sku-reporting/constants/skuSliceRequestJitterMs.js";
import { collectSkusMissingDayPoints } from "./collectSkusMissingDayPoints.js";
import { delayBetweenGroupSliceUnits } from "./delayBetweenGroupSliceUnits.js";
import type { FailedGroupSliceRef } from "./failedGroupSliceRef.js";
import { fetchGroupSliceCardsWithRetry } from "./fetchGroupSliceCardsWithRetry.js";
import { fillSkugrFromGroupSliceCards } from "./fillSkugrFromGroupSliceCards.js";
import { groupSliceAbortReasonFromError } from "./groupSliceAbortReason.js";
import { loadKonkSkugrsForGroupSlice } from "./loadKonkSkugrsForGroupSlice.js";
import { loadKonkSkusForSlice } from "./loadKonkSkusForSlice.js";
import { recountGroupSliceCountersFromDayPoints } from "./recountGroupSliceCountersFromDayPoints.js";
import { runGroupSliceLeftoverProductPages } from "./runGroupSliceLeftoverProductPages.js";
import { writeGroupSliceListingPoints } from "./writeGroupSliceListingPoints.js";

type SliceCounters = {
  count: number;
  invalid: number;
  errors: number;
};

export type GroupSkuSliceKonkOutcome = {
  abortReason: SkuSliceAbortReason | null;
  failedGroups: FailedGroupSliceRef[];
  catalogTotal: number;
};

/**
 * Ночной group-срез: все группы конкурента, fill с листинга, точки пишутся сразу.
 * Leftover — SKU без точки дня после обхода, затем страница товара.
 * ORIGIN_BLOCKED после ретраев обрывает хвост групп и не пишет leftover -1.
 */
export async function runGroupSkuSliceForKonkUtil(args: {
  konkName: string;
  sliceDate: Date;
  counters: SliceCounters;
}): Promise<GroupSkuSliceKonkOutcome> {
  const { konkName, sliceDate, counters } = args;
  const log = createLogger({ module: "sku-slices", konkName });
  const invalidBase = counters.invalid;
  const groups = await loadKonkSkugrsForGroupSlice(konkName);
  const failedGroups: FailedGroupSliceRef[] = [];
  let abortReason: SkuSliceAbortReason | null = null;

  for (let i = 0; i < groups.length; i++) {
    const group = groups[i]!;
    const groupUrl = (group.url ?? "").trim();
    const skugrId = group._id.toString();
    if (!groupUrl) {
      failedGroups.push({ skugrId, url: "" });
      counters.errors += 1;
      log.warn({ skugrId }, "group slice skip: empty url");
    } else {
      try {
        const cards = await fetchGroupSliceCardsWithRetry(konkName, groupUrl);
        await fillSkugrFromGroupSliceCards(group, cards);
        await writeGroupSliceListingPoints({ konkName, sliceDate, cards });
      } catch (err) {
        const reason = groupSliceAbortReasonFromError(err);
        if (reason) {
          abortReason = reason;
          log.error(
            {
              skugrId,
              groupUrl,
              err: err instanceof Error ? err.message : String(err),
              abortReason: reason,
            },
            "group slice aborted",
          );
          break;
        }
        failedGroups.push({ skugrId, url: groupUrl });
        counters.errors += 1;
        log.error(
          {
            skugrId,
            groupUrl,
            err: err instanceof Error ? err.message : String(err),
          },
          "group slice listing fetch failed",
        );
      }
    }

    if (i < groups.length - 1 && abortReason === null) {
      await delayBetweenGroupSliceUnits(konkName);
    }
  }

  const catalog = await loadKonkSkusForSlice(konkName, "_id productId url");

  if (abortReason !== null) {
    await recountGroupSliceCountersFromDayPoints({
      konkName,
      sliceDate,
      catalog,
      counters,
      invalidBase,
      missingPointsAsErrors: true,
    });
    return { abortReason, failedGroups, catalogTotal: catalog.length };
  }

  const leftovers = await collectSkusMissingDayPoints({
    konkName,
    sliceDate,
    skus: catalog,
  });

  const leftoverOutcome = await runGroupSliceLeftoverProductPages({
    konkName,
    sliceDate,
    leftovers,
    counters,
    writeMinusOne: true,
  });

  await recountGroupSliceCountersFromDayPoints({
    konkName,
    sliceDate,
    catalog,
    counters,
    invalidBase,
    missingPointsAsErrors: false,
  });

  return {
    abortReason: leftoverOutcome.abortReason,
    failedGroups,
    catalogTotal: catalog.length,
  };
}
