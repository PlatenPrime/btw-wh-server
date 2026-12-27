import type { GroupSliceCard } from "../../browser/group-slices/types.js";
import { toCanonicalSkuProductId } from "../../skus/utils/toCanonicalSkuProductId.js";

export type GroupSliceStockPrice = {
  stock: number;
  price: number;
};

/**
 * Карточки листинга → канонический Sku.productId. Поздняя карточка с тем же id побеждает.
 */
export function indexGroupSliceCardsBySkuProductId(
  konkName: string,
  cards: readonly GroupSliceCard[],
): Map<string, GroupSliceStockPrice> {
  const map = new Map<string, GroupSliceStockPrice>();
  for (const card of cards) {
    const rawPid = card.productId?.trim() ?? "";
    if (!rawPid) {
      continue;
    }
    map.set(toCanonicalSkuProductId(konkName, rawPid), {
      stock: card.stock,
      price: card.price,
    });
  }
  return map;
}
