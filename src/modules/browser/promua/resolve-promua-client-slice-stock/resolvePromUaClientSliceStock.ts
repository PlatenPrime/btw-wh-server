import { isPromUaHtmlOutOfStock } from "../is-promua-html-out-of-stock/isPromUaHtmlOutOfStock.js";
import { resolvePromUaUnitPrice } from "../resolve-promua-unit-price/resolvePromUaUnitPrice.js";

export type PromUaClientCartOutcome = {
  quantity: number;
  graphqlPrice: number | null;
};

export type ResolvePromUaClientSliceStockResult =
  | { ok: true; quantity: number; unitPrice: number }
  | { ok: false; code: "CART_REQUIRED" | "PARSE_FAILED"; message: string };

/**
 * Остаток client-ingest Prom: OOS HTML с ценой → 0 без корзины;
 * иначе нужен cart outcome с клиента. Сервер к витрине не ходит.
 */
export function resolvePromUaClientSliceStock(input: {
  html: string;
  htmlPrice: number | null | undefined;
  cart?: PromUaClientCartOutcome;
}): ResolvePromUaClientSliceStockResult {
  if (isPromUaHtmlOutOfStock(input.html)) {
    const oosPrice = resolvePromUaUnitPrice(input.htmlPrice, null);
    if (oosPrice !== undefined) {
      return { ok: true, quantity: 0, unitPrice: oosPrice };
    }
  }

  if (!input.cart) {
    return {
      ok: false,
      code: "CART_REQUIRED",
      message: "In-stock Prom page requires cart outcome",
    };
  }

  const unitPrice = resolvePromUaUnitPrice(input.htmlPrice, input.cart.graphqlPrice);
  if (unitPrice === undefined) {
    return {
      ok: false,
      code: "PARSE_FAILED",
      message: "HTML/cart did not contain valid stock/price",
    };
  }

  return { ok: true, quantity: input.cart.quantity, unitPrice };
}
