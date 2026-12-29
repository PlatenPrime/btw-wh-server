import type { BrowserCheerio } from "../../../../utils/cheerioTypes.js";
import { decodeHtmlEntities } from "../../../../utils/decode-html-entities/decodeHtmlEntities.js";
import { resolveHrefAgainstBase } from "../../../../utils/resolve-href-against-base/resolveHrefAgainstBase.js";

export type SvbumListingCardIdentity = {
  productId: string;
  title: string;
  url: string;
  imageUrl: string;
};

function pickImageUrl($card: BrowserCheerio, currentPageUrl: string): string | null {
  const $img = $card.find(".image img").first();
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
  const fromLink = $card.find(".product-title a").first().text();
  const $img = $card.find(".image img").first();
  const raw = fromLink.trim() || $img.attr("alt")?.trim() || $img.attr("title")?.trim() || "";
  return decodeHtmlEntities(raw).replace(/\s+/g, " ").trim();
}

/** Identity карточки листинга: `data-p_id`, title, url, image. */
export function readSvbumListingCardIdentity(
  $card: BrowserCheerio,
  currentPageUrl: string,
): SvbumListingCardIdentity | null {
  const productId = $card.find("button[data-p_id]").first().attr("data-p_id")?.trim() ?? "";
  if (!productId) {
    return null;
  }

  const href = $card.find(".product-title a").first().attr("href")?.trim() ?? "";
  const url = resolveHrefAgainstBase(href, currentPageUrl);
  if (!url) {
    return null;
  }

  const title = pickTitle($card);
  if (!title) {
    return null;
  }

  const imageUrl = pickImageUrl($card, currentPageUrl);
  if (!imageUrl) {
    return null;
  }

  return { productId, title, url, imageUrl };
}
