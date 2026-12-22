import * as cheerio from "cheerio";
import { parseStrippedDecimal } from "../../utils/parse-stripped-decimal/parseStrippedDecimal.js";

/**
 * Цена с карточки Prom company site: `[data-qaid="product_price"]`
 * (`data-qaprice`, иначе текст узла).
 */
export function parsePromUaHtmlProductPrice(html: string): number | undefined {
  if (!html || typeof html !== "string") {
    return undefined;
  }

  const $ = cheerio.load(html);
  const priceElement = $('[data-qaid="product_price"]').first();
  if (priceElement.length === 0) {
    return undefined;
  }

  const priceAttr = priceElement.attr("data-qaprice");
  const priceSource = priceAttr && priceAttr.trim().length > 0 ? priceAttr : priceElement.text();
  const price = parseStrippedDecimal(priceSource);
  return price === null ? undefined : price;
}
