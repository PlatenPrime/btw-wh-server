import * as cheerio from "cheerio";
import type { BrowserCheerio, BrowserCheerioAPI } from "../../../utils/cheerioTypes.js";
import { collectSvbumPackOffers } from "../../utils/svbum-collect-pack-offers/collectSvbumPackOffers.js";
import { parseSvbumAttrNumber } from "../../utils/svbum-html-attrs/parseSvbumAttrNumber.js";
import { parseSvbumPriceNew } from "../../utils/svbum-html-attrs/parseSvbumPriceNew.js";
import { resolveSvbumPackStockPrice } from "../../utils/svbum-resolve-stock-price/resolveSvbumPackStockPrice.js";
import { resolveSvbumSimpleStockPrice } from "../../utils/svbum-resolve-stock-price/resolveSvbumSimpleStockPrice.js";
import { readSvbumListingCardIdentity } from "./svbum-listing-card-identity/readSvbumListingCardIdentity.js";

export type SvbumGroupSliceCard = {
  productId: string;
  title: string;
  url: string;
  imageUrl: string;
  stock: number;
  price: number;
};

function parseListingCardStockPrice(
  $card: BrowserCheerio,
  $: BrowserCheerioAPI,
  title: string,
): { stock: number; price: number } {
  const $optionInputs = $card.find(".options-category input[type='radio'][data-option-quantity]");
  if ($optionInputs.length > 0) {
    return resolveSvbumPackStockPrice(collectSvbumPackOffers($optionInputs, $));
  }

  const qty = parseSvbumAttrNumber(
    $card.find("input[data-product-quantity]").first().attr("data-product-quantity"),
  );
  const unitPrice = parseSvbumPriceNew($card);
  return resolveSvbumSimpleStockPrice({ qty, unitPrice, title });
}

/**
 * Листинг group-среза: identity fill-карточки плюс штучные stock/price.
 * Неразобранный остаток/цена → `-1/-1`, identity для fill сохраняется.
 */
export function parseSvbumGroupListingSliceCards(
  $: cheerio.CheerioAPI,
  currentPageUrl: string,
): Map<string, SvbumGroupSliceCard> {
  const result = new Map<string, SvbumGroupSliceCard>();

  $("li.product-layout .product-thumb").each((_, el) => {
    const $card = $(el);
    const identity = readSvbumListingCardIdentity($card, currentPageUrl);
    if (!identity) {
      return;
    }

    const point = parseListingCardStockPrice($card, $, identity.title);
    result.set(identity.productId, {
      ...identity,
      stock: point.stock,
      price: point.price,
    });
  });

  return result;
}
