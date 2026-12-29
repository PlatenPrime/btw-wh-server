import * as cheerio from "cheerio";
import {
  readSvbumListingCardIdentity,
  type SvbumListingCardIdentity,
} from "./svbum-listing-card-identity/readSvbumListingCardIdentity.js";

export type SvbumGroupPageProduct = SvbumListingCardIdentity;

/**
 * Листинг категории OpenCart (sviatobum.ua): карточки `li.product-layout .product-thumb`.
 * productId — `button[data-p_id]`, не класс `productNNNN`.
 */
export function parseSvbumGroupListingProducts(
  $: cheerio.CheerioAPI,
  currentPageUrl: string,
): Map<string, SvbumGroupPageProduct> {
  const result = new Map<string, SvbumGroupPageProduct>();

  $("li.product-layout .product-thumb").each((_, el) => {
    const identity = readSvbumListingCardIdentity($(el), currentPageUrl);
    if (!identity) {
      return;
    }
    result.set(identity.productId, identity);
  });

  return result;
}
