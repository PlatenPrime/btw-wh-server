import * as cheerio from "cheerio";

const OUT_OF_STOCK_RE = /немає в наявності|нет в наличии/i;

/**
 * Карточка Prom company site помечена как отсутствующая: `[data-qaid="presence_data"]`.
 */
export function isPromUaHtmlOutOfStock(html: string): boolean {
  if (!html || typeof html !== "string") {
    return false;
  }

  const $ = cheerio.load(html);
  const presence = $('[data-qaid="presence_data"]').first().text().trim();
  if (!presence) {
    return false;
  }
  return OUT_OF_STOCK_RE.test(presence);
}
