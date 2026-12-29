import { fetchPageHtml } from "../../utils/fetchPageHtml.js";
import { parseBalun2027ProductHtml } from "./balun2027-parse-product-html/parseBalun2027ProductHtml.js";
import type { Balun2027ProductInfo } from "./balun2027-product-types/balun2027ProductInfo.js";
import { BALUN2027_NEGATIVE_OUTCOME } from "./balun2027-product-types/balun2027ProductInfo.js";

export type { Balun2027ProductInfo } from "./balun2027-product-types/balun2027ProductInfo.js";
export { parseBalun2027ProductHtml } from "./balun2027-parse-product-html/parseBalun2027ProductHtml.js";

/**
 * Витринные остаток и цена со страницы товара balun.ua.
 * @param link — URL страницы товара
 * @throws Error при пустом/не-строковом link
 */
export async function getBalun2027StockData(link: string): Promise<Balun2027ProductInfo> {
  if (!link || typeof link !== "string") {
    throw new Error("Link is required and must be a string");
  }

  try {
    const html = await fetchPageHtml(link, { konkName: "balun2027" });
    return parseBalun2027ProductHtml(html);
  } catch {
    return BALUN2027_NEGATIVE_OUTCOME;
  }
}
