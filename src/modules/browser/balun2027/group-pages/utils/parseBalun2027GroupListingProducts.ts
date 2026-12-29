import * as cheerio from "cheerio";
import type { GroupBrowserProduct } from "../../../group-products/types.js";
import { parseBalun2027GroupListingSliceCards } from "./parseBalun2027GroupListingSliceCards.js";

export type Balun2027GroupPageProduct = GroupBrowserProduct;

/**
 * Fill-листинг: identity + artikul с карточки, без stock/price.
 */
export function parseBalun2027GroupListingProducts(
  $: cheerio.CheerioAPI,
  currentPageUrl: string,
): Map<string, Balun2027GroupPageProduct> {
  const result = new Map<string, Balun2027GroupPageProduct>();
  for (const card of parseBalun2027GroupListingSliceCards($, currentPageUrl).values()) {
    result.set(card.productId, {
      title: card.title,
      url: card.url,
      imageUrl: card.imageUrl,
      productId: card.productId,
      ...(card.artikul ? { artikul: card.artikul } : {}),
    });
  }
  return result;
}
