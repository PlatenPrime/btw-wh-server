import type { GroupSliceCard } from "../../browser/group-slices/types.js";
import { isFullMinusOneSliceStockResult } from "../../slices/utils/isInvalidSliceStockResult.js";
import { indexGroupSliceCardsBySkuProductId } from "./indexGroupSliceCardsBySkuProductId.js";
import { upsertDayPoint } from "./skuSliceMonthStore.js";

export type WriteGroupSliceListingPointsInput = {
  konkName: string;
  sliceDate: Date;
  cards: readonly GroupSliceCard[];
  /** Если задано — писать только эти канонические productId. */
  onlyProductIds?: ReadonlySet<string>;
  /** Компенсация: полный -1/-1 с листинга не сохранять. */
  skipFullMinusOne?: boolean;
};

/**
 * Сразу пишет витринные stock/price карточек листинга. Повтор того же SKU перезаписывает день.
 */
export async function writeGroupSliceListingPoints(
  input: WriteGroupSliceListingPointsInput,
): Promise<string[]> {
  const indexed = indexGroupSliceCardsBySkuProductId(input.konkName, input.cards);
  const written: string[] = [];

  for (const [productId, point] of indexed) {
    if (input.onlyProductIds && !input.onlyProductIds.has(productId)) {
      continue;
    }
    if (input.skipFullMinusOne && isFullMinusOneSliceStockResult(point)) {
      continue;
    }
    await upsertDayPoint(input.konkName, productId, input.sliceDate, point);
    written.push(productId);
  }

  return written;
}
