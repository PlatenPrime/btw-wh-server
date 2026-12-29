import * as cheerio from "cheerio";
import type { Balun2027ProductInfo } from "../balun2027-product-types/balun2027ProductInfo.js";
import { BALUN2027_NEGATIVE_OUTCOME } from "../balun2027-product-types/balun2027ProductInfo.js";
import { parseBalun2027PriceText } from "../parse-balun2027-price-text/parseBalun2027PriceText.js";

function parseCountAvail(raw: string | undefined): number | null {
  if (raw == null || raw.trim() === "") {
    return null;
  }
  const qty = Number(raw.trim());
  if (!Number.isFinite(qty) || qty < 0) {
    return null;
  }
  return qty;
}

function extractArtikul($: cheerio.CheerioAPI): string | undefined {
  let artikul: string | undefined;
  $(".code_plate").each((_, el) => {
    if (artikul) {
      return;
    }
    const text = $(el).text().replace(/\s+/g, " ").trim();
    if (!/^Код:/i.test(text)) {
      return;
    }
    const fromBold = $(el).find("b").first().text().replace(/\s+/g, " ").trim();
    const value = fromBold || text.replace(/^Код:\s*/i, "").trim();
    if (value) {
      artikul = value;
    }
  });
  return artikul;
}

/**
 * Страница товара balun.ua: остаток `.avail[_count_avail]`, цена `.block_price .price b[is_money]`.
 * Второй `.code_plate` — штрихкод, не артикул.
 */
export function parseBalun2027ProductHtml(html: string): Balun2027ProductInfo {
  if (!html || typeof html !== "string") {
    return BALUN2027_NEGATIVE_OUTCOME;
  }

  const $ = cheerio.load(html);
  const $product = $("#uid_product").first();
  if ($product.length === 0) {
    return BALUN2027_NEGATIVE_OUTCOME;
  }

  const title = $("h1").first().text().replace(/\s+/g, " ").trim();
  const artikul = extractArtikul($);
  const stock = parseCountAvail($product.find(".avail").first().attr("_count_avail"));
  if (stock === null) {
    return BALUN2027_NEGATIVE_OUTCOME;
  }

  const price = parseBalun2027PriceText(
    $product.find(".block_price .price b[is_money]").first().text(),
  );
  if (price === null) {
    return BALUN2027_NEGATIVE_OUTCOME;
  }

  let out: Balun2027ProductInfo = { stock, price };
  if (title.length > 0) {
    out = { ...out, title };
  }
  if (artikul) {
    out = { ...out, artikul };
  }
  return out;
}
