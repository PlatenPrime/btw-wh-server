import { isInvalidSliceStockResult } from "../../slices/utils/isInvalidSliceStockResult.js";
import { createLogger } from "../../../logging/createLogger.js";
import type { SkuSliceAbortReason } from "../../sku-reporting/constants/skuSliceRequestJitterMs.js";
import { delayBetweenGroupSliceUnits } from "./delayBetweenGroupSliceUnits.js";
import type { FailedGroupSliceRef } from "./failedGroupSliceRef.js";
import { fetchGroupSliceCardsWithRetry } from "./fetchGroupSliceCardsWithRetry.js";
import { fillSkugrFromGroupSliceCards } from "./fillSkugrFromGroupSliceCards.js";
import { groupSliceAbortReasonFromError } from "./groupSliceAbortReason.js";
import { indexGroupSliceCardsBySkuProductId } from "./indexGroupSliceCardsBySkuProductId.js";
import { loadKonkSkugrsForGroupSlice } from "./loadKonkSkugrsForGroupSlice.js";
import { loadKonkSkusForSlice } from "./loadKonkSkusForSlice.js";
import { runGroupSliceLeftoverProductPages } from "./runGroupSliceLeftoverProductPages.js";
import { upsertDayPoint } from "./skuSliceMonthStore.js";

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

async function writeSkuPoint(args: {
  konkName: string;
  sliceDate: Date;
  productKey: string;
  stock: number;
  price: number;
  counters: SliceCounters;
}): Promise<void> {
  const dataItem = { stock: args.stock, price: args.price };
  await upsertDayPoint(args.konkName, args.productKey, args.sliceDate, dataItem);
  if (isInvalidSliceStockResult(dataItem)) {
    args.counters.invalid += 1;
  } else {
    args.counters.count += 1;
  }
}

/**
 * Ночной group-срез: все группы конкурента, fill с листинга, leftover — страница товара.
 * ORIGIN_BLOCKED после ретраев обрывает хвост групп и не пишет leftover -1.
 */
export async function runGroupSkuSliceForKonkUtil(args: {
  konkName: string;
  sliceDate: Date;
  counters: SliceCounters;
}): Promise<GroupSkuSliceKonkOutcome> {
  const { konkName, sliceDate, counters } = args;
  const log = createLogger({ module: "sku-slices", konkName });
  const groups = await loadKonkSkugrsForGroupSlice(konkName);
  const found = new Map<string, { stock: number; price: number }>();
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
        const indexed = indexGroupSliceCardsBySkuProductId(konkName, cards);
        for (const [productId, point] of indexed) {
          found.set(productId, point);
        }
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
  const leftovers: typeof catalog = [];

  for (const sku of catalog) {
    const productKey = (sku.productId ?? "").trim();
    if (!productKey) {
      continue;
    }
    const point = found.get(productKey);
    if (point) {
      await writeSkuPoint({
        konkName,
        sliceDate,
        productKey,
        stock: point.stock,
        price: point.price,
        counters,
      });
      continue;
    }
    leftovers.push(sku);
  }

  if (abortReason !== null) {
    counters.errors += leftovers.length;
    return { abortReason, failedGroups, catalogTotal: catalog.length };
  }

  const leftoverOutcome = await runGroupSliceLeftoverProductPages({
    konkName,
    sliceDate,
    leftovers,
    counters,
    writeMinusOne: true,
  });

  return {
    abortReason: leftoverOutcome.abortReason,
    failedGroups,
    catalogTotal: catalog.length,
  };
}
