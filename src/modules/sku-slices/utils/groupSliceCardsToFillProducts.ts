import type { GroupSliceCard } from "../../browser/group-slices/types.js";
import type { GroupBrowserProduct } from "../../browser/group-products/types.js";

/**
 * Карточки group-среза → fill identity. Без title/url/image карточку в fill не отдаём.
 */
export function groupSliceCardsToFillProducts(
  cards: readonly GroupSliceCard[],
): GroupBrowserProduct[] {
  const products: GroupBrowserProduct[] = [];
  for (const card of cards) {
    const productId = card.productId?.trim() ?? "";
    const title = card.title?.trim() ?? "";
    const url = card.url?.trim() ?? "";
    const imageUrl = card.imageUrl?.trim() ?? "";
    if (!productId || !title || !url || !imageUrl) {
      continue;
    }
    const artikul = card.artikul?.replace(/\s+/g, " ").trim();
    products.push({
      productId,
      title,
      url,
      imageUrl,
      ...(artikul ? { artikul } : {}),
    });
  }
  return products;
}
