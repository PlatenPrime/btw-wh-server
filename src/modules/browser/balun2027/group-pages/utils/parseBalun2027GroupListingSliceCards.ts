import * as cheerio from "cheerio";
import type { BrowserCheerio } from "../../../utils/cheerioTypes.js";
import { decodeHtmlEntities } from "../../../utils/decode-html-entities/decodeHtmlEntities.js";
import { resolveHrefAgainstBase } from "../../../utils/resolve-href-against-base/resolveHrefAgainstBase.js";
import { parseBalun2027PriceText } from "../../utils/parse-balun2027-price-text/parseBalun2027PriceText.js";
import { resolveBalun2027ImageUrl } from "../../utils/resolve-balun2027-image-url/resolveBalun2027ImageUrl.js";

export type Balun2027GroupSliceCard = {
  productId: string;
  title: string;
  url: string;
  imageUrl: string;
  stock: number;
  price: number;
  artikul?: string;
};

function pickTitle($card: BrowserCheerio): string {
  const fromHeading = $card.find(".h").first().text();
  const fromAlt = $card.find("img").first().attr("alt") ?? "";
  return decodeHtmlEntities(fromHeading.trim() || fromAlt.trim())
    .replace(/\s+/g, " ")
    .trim();
}

function pickArtikul($: cheerio.CheerioAPI, $card: BrowserCheerio): string | undefined {
  let artikul: string | undefined;
  $card.find(".parameter").each((_, el) => {
    if (artikul) {
      return;
    }
    const $param = $(el);
    const text = $param.text().replace(/\s+/g, " ").trim();
    if (!/^Код:/i.test(text)) {
      return;
    }
    const fromSpan = $param.find("span").last().text().replace(/\s+/g, " ").trim();
    const value = fromSpan || text.replace(/^Код:\s*/i, "").trim();
    if (value) {
      artikul = value;
    }
  });
  return artikul;
}

function isListingOos($card: BrowserCheerio): boolean {
  const className = $card.attr("class") ?? "";
  if (/\bitem_avail_2\b/.test(className)) {
    return true;
  }
  const availText = $card.find(".avail_name").first().text().replace(/\s+/g, " ").trim();
  return /очікується/i.test(availText);
}

function pickListingStock($card: BrowserCheerio): number {
  if (isListingOos($card)) {
    return 0;
  }
  const raw = $card.find(".to_cart input[max], input.counter[max]").first().attr("max")?.trim();
  if (!raw) {
    return -1;
  }
  const qty = Number(raw);
  if (!Number.isFinite(qty) || qty < 0) {
    return -1;
  }
  return qty;
}

function pickListingPrice($card: BrowserCheerio): number {
  const parsed = parseBalun2027PriceText($card.find(".inf .price b[is_money]").first().text());
  return parsed === null ? -1 : parsed;
}

function readListingCard(
  $: cheerio.CheerioAPI,
  $card: BrowserCheerio,
  currentPageUrl: string,
): Balun2027GroupSliceCard | null {
  const productId = $card.attr("product_id")?.trim() ?? "";
  const href = $card.attr("href")?.trim() ?? "";
  const url = href ? resolveHrefAgainstBase(href, currentPageUrl) : null;
  const title = pickTitle($card);
  const $img = $card.find(".img img, img").first();
  const imageUrl = resolveBalun2027ImageUrl(
    $img.attr("src"),
    $img.attr("data-src"),
    currentPageUrl,
  );
  if (!productId || !url || !title || !imageUrl) {
    return null;
  }
  const artikul = pickArtikul($, $card);
  return {
    productId,
    title,
    url,
    imageUrl,
    stock: pickListingStock($card),
    price: pickListingPrice($card),
    ...(artikul ? { artikul } : {}),
  };
}

/**
 * Листинг balun.ua: identity + витринные stock/price.
 * Цена — видимый `.inf .price b[is_money]` (скидка), не `.price_multi span[price]`.
 * Остаток — `input[max]`; OOS `item_avail_2` / «Очікується» → `0`.
 */
export function parseBalun2027GroupListingSliceCards(
  $: cheerio.CheerioAPI,
  currentPageUrl: string,
): Map<string, Balun2027GroupSliceCard> {
  const result = new Map<string, Balun2027GroupSliceCard>();
  $("a.item[product_id]").each((_, el) => {
    const card = readListingCard($, $(el), currentPageUrl);
    if (!card) {
      return;
    }
    result.set(card.productId, card);
  });
  return result;
}
