import { describe, expect, it } from "vitest";
import { resolvePromUaClientSliceStock } from "../resolvePromUaClientSliceStock.js";

const OOS_HTML = `<li data-qaid="presence_data">Немає в наявності</li>`;
const IN_STOCK_HTML = `<li data-qaid="presence_data">Готово до відправки</li>`;

describe("resolvePromUaClientSliceStock", () => {
  it("returns stock 0 from OOS HTML with price and ignores missing cart", () => {
    expect(
      resolvePromUaClientSliceStock({
        html: OOS_HTML,
        htmlPrice: 6.58,
      }),
    ).toEqual({ ok: true, quantity: 0, unitPrice: 6.58 });
  });

  it("requires cart for in-stock HTML", () => {
    expect(
      resolvePromUaClientSliceStock({
        html: IN_STOCK_HTML,
        htmlPrice: 1.5,
      }),
    ).toMatchObject({ ok: false, code: "CART_REQUIRED" });
  });

  it("uses cart quantity and HTML price for in-stock", () => {
    expect(
      resolvePromUaClientSliceStock({
        html: IN_STOCK_HTML,
        htmlPrice: 1.5,
        cart: { quantity: 12, graphqlPrice: 9 },
      }),
    ).toEqual({ ok: true, quantity: 12, unitPrice: 1.5 });
  });

  it("falls back to graphql price when HTML price is missing", () => {
    expect(
      resolvePromUaClientSliceStock({
        html: IN_STOCK_HTML,
        htmlPrice: undefined,
        cart: { quantity: 3, graphqlPrice: 2.2 },
      }),
    ).toEqual({ ok: true, quantity: 3, unitPrice: 2.2 });
  });

  it("fails OOS without price and without cart", () => {
    expect(
      resolvePromUaClientSliceStock({
        html: OOS_HTML,
        htmlPrice: undefined,
      }),
    ).toMatchObject({ ok: false, code: "CART_REQUIRED" });
  });

  it("fails when neither HTML nor cart has a price", () => {
    expect(
      resolvePromUaClientSliceStock({
        html: IN_STOCK_HTML,
        htmlPrice: undefined,
        cart: { quantity: 1, graphqlPrice: null },
      }),
    ).toMatchObject({ ok: false, code: "PARSE_FAILED" });
  });
});
