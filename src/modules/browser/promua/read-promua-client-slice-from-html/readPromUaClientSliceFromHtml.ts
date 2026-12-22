import * as cheerio from "cheerio";
import { extractPromUaProductArtikul } from "../extract-promua-product-artikul/extractPromUaProductArtikul.js";
import type { PromUaClientCartOutcome } from "../resolve-promua-client-slice-stock/resolvePromUaClientSliceStock.js";
import { resolvePromUaClientSliceStock } from "../resolve-promua-client-slice-stock/resolvePromUaClientSliceStock.js";
import { parseBalunHtmlPrice } from "../../balun/utils/parse-balun-html-price/parseBalunHtmlPrice.js";
import { normalizeBalunOutcome } from "../../balun/utils/balun-normalize-outcome/normalizeBalunOutcome.js";
import type { BalunProductInfo } from "../../balun/utils/balun-product-types/balunProductInfo.js";
import { BALUN_NEGATIVE_OUTCOME } from "../../balun/utils/balun-product-types/balunProductInfo.js";
import {
  parseDojdevikPackagePriceFromDom,
  parseDojdevikTitleFromDom,
} from "../../dojdevik/utils/dojdevik-product-price-from-dom/parseDojdevikPackagePriceFromDom.js";
import { extractDojdevikPackCount } from "../../dojdevik/utils/extract-dojdevik-pack-count/extractDojdevikPackCount.js";
import { normalizeDojdevikOutcome } from "../../dojdevik/utils/dojdevik-normalize-outcome/normalizeDojdevikOutcome.js";
import type { DojdevikProductInfo } from "../../dojdevik/utils/dojdevik-product-types/dojdevikProductInfo.js";
import { DOJDEVIK_NEGATIVE_OUTCOME } from "../../dojdevik/utils/dojdevik-product-types/dojdevikProductInfo.js";
import { isPromUaCompanySiteKonk } from "../../../slices/config/promUaCompanySiteKonks.js";
import { normalizeCompetitorName } from "../../../slices/config/excludedCompetitors.js";

export type PromUaClientSliceParseResult =
  | { ok: true; stock: number; price: number; artikul?: string }
  | { ok: false; code: "CART_REQUIRED" | "PARSE_FAILED"; message: string };

function toSliceResult(
  outcome: { stock: number; price: number; artikul?: string },
  negative: { stock: number; price: number },
): PromUaClientSliceParseResult {
  if (outcome.stock === negative.stock && outcome.price === negative.price) {
    return {
      ok: false,
      code: "PARSE_FAILED",
      message: "HTML/cart did not contain valid stock/price",
    };
  }
  return outcome.artikul
    ? { ok: true, stock: outcome.stock, price: outcome.price, artikul: outcome.artikul }
    : { ok: true, stock: outcome.stock, price: outcome.price };
}

/**
 * Client-ingest остаток Prom company site из HTML (+ cart для in-stock).
 */
export function readPromUaClientSliceFromHtml(input: {
  konkName: string;
  html: string;
  cart?: PromUaClientCartOutcome;
}): PromUaClientSliceParseResult {
  const konkName = normalizeCompetitorName(input.konkName);
  if (!isPromUaCompanySiteKonk(konkName)) {
    return { ok: false, code: "PARSE_FAILED", message: "Konk is not a Prom company site" };
  }

  if (konkName === "balun") {
    const htmlPrice = parseBalunHtmlPrice(input.html);
    const resolved = resolvePromUaClientSliceStock({
      html: input.html,
      htmlPrice,
      cart: input.cart,
    });
    if (!resolved.ok) {
      return resolved;
    }
    const artikul = extractPromUaProductArtikul(input.html);
    const outcome: BalunProductInfo = normalizeBalunOutcome(
      resolved.quantity,
      resolved.unitPrice,
      artikul,
    );
    return toSliceResult(outcome, BALUN_NEGATIVE_OUTCOME);
  }

  const $ = cheerio.load(input.html);
  const htmlPrice = parseDojdevikPackagePriceFromDom($);
  const resolved = resolvePromUaClientSliceStock({
    html: input.html,
    htmlPrice,
    cart: input.cart,
  });
  if (!resolved.ok) {
    return resolved;
  }
  const title = parseDojdevikTitleFromDom($);
  const packSize = extractDojdevikPackCount(input.html);
  const artikul = extractPromUaProductArtikul(input.html);
  const outcome: DojdevikProductInfo = normalizeDojdevikOutcome(
    resolved.quantity,
    resolved.unitPrice,
    packSize,
    title,
    artikul,
  );
  return toSliceResult(outcome, DOJDEVIK_NEGATIVE_OUTCOME);
}
