import { createLogger } from "../../../logging/createLogger.js";
import { Skugr } from "../../skugrs/models/Skugr.js";
import { collectSkusMissingDayPoints } from "./collectSkusMissingDayPoints.js";
import { fetchGroupSliceCardsWithRetry } from "./fetchGroupSliceCardsWithRetry.js";
import { fillSkugrFromGroupSliceCards } from "./fillSkugrFromGroupSliceCards.js";
import { groupSliceAbortReasonFromError } from "./groupSliceAbortReason.js";
import { recountGroupSliceCountersFromDayPoints } from "./recountGroupSliceCountersFromDayPoints.js";
import { runGroupSliceLeftoverProductPages } from "./runGroupSliceLeftoverProductPages.js";
import { writeGroupSliceListingPoints } from "./writeGroupSliceListingPoints.js";
import { Sku } from "../../skus/models/Sku.js";

type SkuRow = {
  _id?: { toString(): string };
  productId?: string;
  url?: string;
};

export type GroupSkugrTodayCounters = {
  count: number;
  invalid: number;
  errors: number;
};

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    const err = new Error("Aborted");
    err.name = "AbortError";
    throw err;
  }
}

/**
 * Ручной group-срез одной группы: retry листинга, fill, точки листинга сразу,
 * leftover SKU без точки дня — страница товара.
 */
export async function runGroupSkuSliceForSkugrTodayUtil(args: {
  konkName: string;
  sliceDate: Date;
  skugrId: string;
  groupUrl: string;
  withPid: SkuRow[];
  counters: GroupSkugrTodayCounters;
  signal?: AbortSignal;
  onProgress?: (done: number, total: number, message?: string) => void;
}): Promise<void> {
  const { konkName, sliceDate, skugrId, groupUrl, counters, signal, onProgress } = args;
  const log = createLogger({ module: "sku-slices", konkName });
  throwIfAborted(signal);
  const invalidBase = counters.invalid;

  const url = groupUrl.trim();
  if (!url) {
    log.warn({ skugrId }, "skugr group slice skip: empty url");
    counters.errors += 1;
  } else {
    try {
      const cards = await fetchGroupSliceCardsWithRetry(konkName, url);
      const skugr = await Skugr.findById(skugrId).exec();
      if (skugr) {
        await fillSkugrFromGroupSliceCards(skugr, cards);
      }
      await writeGroupSliceListingPoints({ konkName, sliceDate, cards });
    } catch (err) {
      const reason = groupSliceAbortReasonFromError(err);
      counters.errors += 1;
      log.error(
        { skugrId, err: err instanceof Error ? err.message : String(err) },
        reason
          ? "skugr group slice listing aborted after retries"
          : "skugr group slice listing fetch failed",
      );
      if (reason) {
        counters.errors += args.withPid.length;
        return;
      }
    }
  }

  const skugr = await Skugr.findById(skugrId).select("skus").lean();
  const skuIds = [...new Set((skugr?.skus ?? []).map((id) => id.toString()))];
  const skus =
    skuIds.length === 0
      ? []
      : ((await Sku.find({ _id: { $in: skuIds }, konkName })
          .select("_id productId url")
          .lean()) as SkuRow[]);
  const withPid = skus.filter((s) => (s.productId ?? "").trim() !== "");
  const progressTotal = Math.max(withPid.length, 1);
  onProgress?.(0, progressTotal, "Starting skugr group listing scrape");

  const leftovers = await collectSkusMissingDayPoints({
    konkName,
    sliceDate,
    skus: withPid,
  });

  if (leftovers.length > 0) {
    const leftoverRows = leftovers.map((sku) => ({
      _id: sku._id ?? { toString: () => "" },
      productId: sku.productId,
      url: sku.url,
    }));
    const leftoverOutcome = await runGroupSliceLeftoverProductPages({
      konkName,
      sliceDate,
      leftovers: leftoverRows.filter((row) => row._id.toString() !== ""),
      counters,
      writeMinusOne: true,
    });
    if (leftoverOutcome.abortReason) {
      await recountGroupSliceCountersFromDayPoints({
        konkName,
        sliceDate,
        catalog: withPid,
        counters,
        invalidBase,
        missingPointsAsErrors: false,
      });
      return;
    }
  }

  await recountGroupSliceCountersFromDayPoints({
    konkName,
    sliceDate,
    catalog: withPid,
    counters,
    invalidBase,
    missingPointsAsErrors: false,
  });
  onProgress?.(withPid.length, progressTotal, `SKU ${withPid.length}/${withPid.length}`);
}
