import type { BrowserCheerio, BrowserCheerioAPI } from "../../../utils/cheerioTypes.js";
import { parseSvbumAttrNumber } from "../svbum-html-attrs/parseSvbumAttrNumber.js";
import { parseSvbumOfferPrice } from "../svbum-html-attrs/parseSvbumOfferPrice.js";
import { extractSvbumPackCount } from "../svbum-pack-count/extractSvbumPackCount.js";
import type { SvbumPackOffer } from "../svbum-resolve-stock-price/resolveSvbumPackStockPrice.js";

function pickOptionName($input: BrowserCheerio): string {
  const $label = $input.closest("label");
  const fromProduct = $label.find(".product-option--name").first().text();
  if (fromProduct.trim()) {
    return fromProduct;
  }
  return $label.find(".option-quantity--name").first().text();
}

/**
 * Radio `data-option-quantity` → фасовки. Битые qty/цена пропускаются.
 * Имя варианта: карточка товара или листинг.
 */
export function collectSvbumPackOffers(
  $inputs: BrowserCheerio,
  $: BrowserCheerioAPI,
): SvbumPackOffer[] {
  const offers: SvbumPackOffer[] = [];

  $inputs.each((_, el) => {
    const $input = $(el);
    const qty = parseSvbumAttrNumber($input.attr("data-option-quantity"));
    if (qty === null || qty < 0 || !Number.isInteger(qty)) {
      return;
    }

    const packPrice = parseSvbumOfferPrice($input);
    if (packPrice === null) {
      return;
    }

    const packSize = extractSvbumPackCount(pickOptionName($input)) ?? 1;
    offers.push({ packSize, qty, packPrice });
  });

  return offers;
}
