import { isOriginBlockedError } from "../../browser/utils/browserOriginBlockedError.js";
import { isPromUaRateLimitedError } from "../../browser/promua/promua-rate-limited-error/promUaRateLimitedError.js";
import { logModuleError, logModuleInfo, logModuleWarn } from "../../../logging/logModuleError.js";
import { delayBetweenGroupSliceUnits } from "../../sku-slices/utils/delayBetweenGroupSliceUnits.js";
import type { FailedGroupSliceRef } from "../../sku-slices/utils/failedGroupSliceRef.js";
import { fetchGroupSliceCardsWithRetry } from "../../sku-slices/utils/fetchGroupSliceCardsWithRetry.js";
import { fillSkugrFromGroupSliceCards } from "../../sku-slices/utils/fillSkugrFromGroupSliceCards.js";
import { indexGroupSliceCardsBySkuProductId } from "../../sku-slices/utils/indexGroupSliceCardsBySkuProductId.js";
import { loadKonkSkugrsForGroupSlice } from "../../sku-slices/utils/loadKonkSkugrsForGroupSlice.js";
import { runGroupSliceLeftoverProductPages } from "../../sku-slices/utils/runGroupSliceLeftoverProductPages.js";
import { upsertDayPoint } from "../../sku-slices/utils/skuSliceMonthStore.js";
import { Sku } from "../../skus/models/Sku.js";
import { isFullMinusOneSliceStockResult } from "../../slices/utils/isInvalidSliceStockResult.js";

export type CompensatingGroupSliceStats = {
  refetched: number;
  updated: number;
};

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    const err = new Error("Aborted");
    err.name = "AbortError";
    throw err;
  }
}

/**
 * Компенсация group-konk: retry листинга групп с invalid SKU, leftover — страница товара.
 * Пишет точку только если ответ не полный -1/-1.
 */
export async function runCompensatingGroupSliceForKonk(args: {
  konkName: string;
  sliceDate: Date;
  invalidProductIds: readonly string[];
  signal?: AbortSignal;
  onProgress?: (done: number, total: number, message?: string) => void;
}): Promise<
  CompensatingGroupSliceStats & { updatedProductIds: string[]; failedGroups: FailedGroupSliceRef[] }
> {
  const { konkName, sliceDate, invalidProductIds, signal, onProgress } = args;
  const invalidSet = new Set(invalidProductIds.map((id) => id.trim()).filter(Boolean));
  if (invalidSet.size === 0) {
    return { refetched: 0, updated: 0, updatedProductIds: [], failedGroups: [] };
  }

  const skus = (await Sku.find({
    konkName,
    productId: { $in: [...invalidSet] },
  })
    .select("_id productId url")
    .lean()) as Array<{ _id: { toString(): string }; productId?: string; url?: string }>;

  const skuIdToProductId = new Map<string, string>();
  const skuByProductId = new Map<string, (typeof skus)[number]>();
  for (const sku of skus) {
    const productId = (sku.productId ?? "").trim();
    if (!productId) {
      continue;
    }
    skuIdToProductId.set(sku._id.toString(), productId);
    skuByProductId.set(productId, sku);
  }

  if (skuIdToProductId.size === 0) {
    logModuleWarn("slice-compensation", "compensating group: no sku entities for invalid keys", {
      konkName,
      invalidCount: invalidSet.size,
    });
    return { refetched: 0, updated: 0, updatedProductIds: [], failedGroups: [] };
  }

  const groups = await loadKonkSkugrsForGroupSlice(konkName);
  const groupsToCrawl = groups.filter((group) =>
    (group.skus ?? []).some((skuId) => skuIdToProductId.has(skuId.toString())),
  );

  const found = new Map<string, { stock: number; price: number }>();
  const failedGroups: FailedGroupSliceRef[] = [];
  const progressTotal = Math.max(groupsToCrawl.length, 1);
  onProgress?.(0, progressTotal, "Starting compensating group listing");

  for (let i = 0; i < groupsToCrawl.length; i++) {
    throwIfAborted(signal);
    const group = groupsToCrawl[i]!;
    const groupUrl = (group.url ?? "").trim();
    const skugrId = group._id.toString();
    if (!groupUrl) {
      failedGroups.push({ skugrId, url: "" });
      logModuleWarn("slice-compensation", "compensating group skip: empty url", {
        konkName,
        skugrId,
      });
    } else {
      try {
        const cards = await fetchGroupSliceCardsWithRetry(konkName, groupUrl);
        await fillSkugrFromGroupSliceCards(group, cards);
        const indexed = indexGroupSliceCardsBySkuProductId(konkName, cards);
        for (const [productId, point] of indexed) {
          found.set(productId, point);
        }
      } catch (err) {
        if (isPromUaRateLimitedError(err) || isOriginBlockedError(err)) {
          logModuleError("slice-compensation", err, "compensating group listing aborted", {
            konkName,
            skugrId,
            groupUrl,
          });
          throw err;
        }
        failedGroups.push({ skugrId, url: groupUrl });
        logModuleError("slice-compensation", err, "compensating group listing fetch failed", {
          konkName,
          skugrId,
          groupUrl,
        });
      }
    }

    onProgress?.(i + 1, progressTotal, `Group ${i + 1}/${groupsToCrawl.length}`);
    if (i < groupsToCrawl.length - 1) {
      throwIfAborted(signal);
      await delayBetweenGroupSliceUnits(konkName);
    }
  }

  let refetched = 0;
  let updated = 0;
  const updatedProductIds: string[] = [];
  const leftovers: Array<{ _id: { toString(): string }; productId?: string; url?: string }> = [];

  for (const productKey of invalidSet) {
    const point = found.get(productKey);
    if (!point) {
      const sku = skuByProductId.get(productKey);
      if (sku) {
        leftovers.push(sku);
      } else {
        logModuleInfo("slice-compensation", "compensating group sku missing on listing", {
          konkName,
          productKey,
          kind: "group",
        });
      }
      continue;
    }
    refetched += 1;
    let wrote = 0;
    if (!isFullMinusOneSliceStockResult(point)) {
      await upsertDayPoint(konkName, productKey, sliceDate, point);
      wrote = 1;
      updated += 1;
      updatedProductIds.push(productKey);
    }
    logModuleInfo("slice-compensation", "compensating group refetch result", {
      konkName,
      productKey,
      kind: "group",
      stock: point.stock,
      price: point.price,
      updated: wrote === 1,
    });
  }

  if (leftovers.length > 0) {
    const leftoverOutcome = await runGroupSliceLeftoverProductPages({
      konkName,
      sliceDate,
      leftovers,
      writeMinusOne: false,
      onUpdated: (productId) => {
        updatedProductIds.push(productId);
      },
    });
    refetched += leftoverOutcome.refetched;
    updated += leftoverOutcome.updated;
    if (leftoverOutcome.abortReason) {
      const err = new Error(`compensating leftover aborted: ${leftoverOutcome.abortReason}`);
      throw err;
    }
  }

  return { refetched, updated, updatedProductIds, failedGroups };
}
