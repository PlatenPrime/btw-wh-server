import * as cheerio from "cheerio";
import type { BrowserCheerio } from "../../../utils/cheerioTypes.js";
import { decodeHtmlEntities } from "../../../utils/decode-html-entities/decodeHtmlEntities.js";
import { resolveHrefAgainstBase } from "../../../utils/resolve-href-against-base/resolveHrefAgainstBase.js";

export type PartymallGroupPageProduct = {
  productId: string;
  title: string;
  url: string;
  imageUrl: string;
  /** Витринный остаток в пачках; `-1` если карточку не удалось разобрать. */
  stock: number;
  /** Витринная цена пачки; `-1` если карточку не удалось разобрать. */
  price: number;
};

function pickImageUrl($card: BrowserCheerio, currentPageUrl: string): string | null {
  const $img = $card.find(".ds-module-img-box img").first();
  const src = $img.attr("src")?.trim() ?? "";
  if (!src) {
    return null;
  }
  const resolved = resolveHrefAgainstBase(src, currentPageUrl);
  if (resolved) {
    return resolved;
  }
  return src.startsWith("http") ? src : null;
}

function pickTitle($card: BrowserCheerio): string {
  const fromLink = $card.find("a.ds-module-title").first().text();
  const $img = $card.find(".ds-module-img-box img").first();
  const raw = fromLink.trim() || $img.attr("alt")?.trim() || $img.attr("title")?.trim() || "";
  return decodeHtmlEntities(raw).replace(/\s+/g, " ").trim();
}

function parseListingPriceText(raw: string): number | null {
  const normalized = raw.replace(/\s+/g, " ").replace(",", ".").trim();
  const match = normalized.match(/(\d+(?:\.\d+)?)/);
  if (!match?.[1]) {
    return null;
  }
  const value = parseFloat(match[1]);
  return Number.isFinite(value) ? value : null;
}

function pickListingPrice($card: BrowserCheerio): number {
  const parsed = parseListingPriceText($card.find(".ds-module-price .ds-price-new").first().text());
  return parsed === null ? -1 : parsed;
}

function pickListingStock($card: BrowserCheerio): number {
  const $stock = $card.find(".ds-module-stock").first();
  if ($stock.length === 0) {
    return -1;
  }
  const text = $stock.text().replace(/\s+/g, " ").trim();
  const isOos =
    $stock.hasClass("red-text") ||
    /немає\s+в\s+наявності/i.test(text) ||
    /нет\s+в\s+наличии/i.test(text);

  const match = text.match(/(\d+)\s*$/) ?? text.match(/:\s*(\d+)/);
  if (match?.[1]) {
    const qty = parseInt(match[1], 10);
    if (Number.isFinite(qty) && qty >= 0) {
      return isOos ? 0 : qty;
    }
  }

  if (isOos) {
    return 0;
  }
  return -1;
}

/**
 * Листинг категории partymall.ua: карточки в `.ds-category-products`.
 * `data-pid="0000"` — заголовок таблицы, пропускаем. 404 → пустая Map.
 * Цена и остаток — сырые витринные значения пачки, без pack-конверсии.
 */
export function parsePartymallGroupListingProducts(
  $: cheerio.CheerioAPI,
  currentPageUrl: string,
): Map<string, PartymallGroupPageProduct> {
  const result = new Map<string, PartymallGroupPageProduct>();

  if ($(".error-404-wrapper").length > 0) {
    return result;
  }

  $(".ds-category-products .ds-module-item[data-pid]").each((_, el) => {
    const $card = $(el);
    const productId = $card.attr("data-pid")?.trim() ?? "";
    if (!productId || productId === "0000") {
      return;
    }

    const $link = $card.find("a.ds-module-title").first();
    const href = $link.attr("href")?.trim() ?? "";
    const url = resolveHrefAgainstBase(href, currentPageUrl);
    if (!url) {
      return;
    }

    const title = pickTitle($card);
    if (!title) {
      return;
    }

    const imageUrl = pickImageUrl($card, currentPageUrl);
    if (!imageUrl) {
      return;
    }

    result.set(productId, {
      productId,
      title,
      url,
      imageUrl,
      stock: pickListingStock($card),
      price: pickListingPrice($card),
    });
  });

  return result;
}
