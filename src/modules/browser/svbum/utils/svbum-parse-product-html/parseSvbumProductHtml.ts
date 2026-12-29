import * as cheerio from "cheerio";
import type { BrowserCheerio, BrowserCheerioAPI } from "../../../utils/cheerioTypes.js";
import { collectSvbumPackOffers } from "../svbum-collect-pack-offers/collectSvbumPackOffers.js";
import { parseSvbumAttrNumber } from "../svbum-html-attrs/parseSvbumAttrNumber.js";
import { parseSvbumPriceNew } from "../svbum-html-attrs/parseSvbumPriceNew.js";
import type { SvbumProductInfo } from "../svbum-product-types/svbumProductInfo.js";
import { SVBUM_NEGATIVE_OUTCOME } from "../svbum-product-types/svbumProductInfo.js";
import { resolveSvbumPackStockPrice } from "../svbum-resolve-stock-price/resolveSvbumPackStockPrice.js";
import { resolveSvbumSimpleStockPrice } from "../svbum-resolve-stock-price/resolveSvbumSimpleStockPrice.js";

function withMeta(
  result: { stock: number; price: number },
  title: string,
  artikul: string | undefined,
): SvbumProductInfo {
  if (result.stock === -1 && result.price === -1) {
    return SVBUM_NEGATIVE_OUTCOME;
  }

  let out: SvbumProductInfo = result;
  if (title.length > 0) {
    out = { ...out, title };
  }
  if (artikul) {
    out = { ...out, artikul };
  }
  return out;
}

function extractSvbumArtikul($: BrowserCheerioAPI): string | undefined {
  let found: string | undefined;
  $("li").each((_, el) => {
    if (found) return;
    const $li = $(el);
    const text = $li.text().replace(/\s+/g, " ").trim();
    if (!/^Артикул:/i.test(text)) return;
    const strong = $li.find("strong").first().text().trim();
    if (strong) {
      found = strong;
      return;
    }
    const after = text.replace(/^Артикул:\s*/i, "").trim();
    if (after) found = after;
  });
  return found;
}

function parseSimpleProduct(
  $product: BrowserCheerio,
  title: string,
  artikul: string | undefined,
): SvbumProductInfo {
  const qty = parseSvbumAttrNumber(
    $product.find("input[data-product-quantity]").first().attr("data-product-quantity"),
  );
  const unitPrice = parseSvbumPriceNew($product.find(".product-control-price").first());
  return withMeta(resolveSvbumSimpleStockPrice({ qty, unitPrice, title }), title, artikul);
}

/**
 * Парсит HTML карточки sviatobum.ua: цена за штуку и остаток в штуках из `#product`.
 * JSON-LD и блоки рекомендаций игнорируются.
 */
export function parseSvbumProductHtml(html: string): SvbumProductInfo {
  if (!html || typeof html !== "string") {
    return SVBUM_NEGATIVE_OUTCOME;
  }

  const $ = cheerio.load(html);
  const $product = $("#product").first();
  if ($product.length === 0) {
    return SVBUM_NEGATIVE_OUTCOME;
  }

  const title = $("h1.page-title").first().text().trim();
  const artikul = extractSvbumArtikul($);
  const $optionInputs = $product.find(
    ".product-options-list input[type='radio'][data-option-quantity]",
  );
  if ($optionInputs.length > 0) {
    const offers = collectSvbumPackOffers($optionInputs, $);
    return withMeta(resolveSvbumPackStockPrice(offers), title, artikul);
  }

  return parseSimpleProduct($product, title, artikul);
}
