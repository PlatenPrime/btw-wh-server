import { describe, expect, it } from "vitest";
import { readPromUaClientSliceFromHtml } from "../readPromUaClientSliceFromHtml.js";

describe("readPromUaClientSliceFromHtml", () => {
  it("parses balun OOS from HTML without cart", () => {
    const html = `
      <span data-qaid="product_code" title="01729">01729</span>
      <span data-qaid="product_price" data-qaprice="6.58">6,58 ₴</span>
      <li data-qaid="presence_data">Немає в наявності</li>
    `;
    expect(readPromUaClientSliceFromHtml({ konkName: "balun", html })).toEqual({
      ok: true,
      stock: 0,
      price: 6.58,
      artikul: "01729",
    });
  });

  it("requires cart for in-stock balun", () => {
    const html = `<span data-qaid="product_price" data-qaprice="1.46">1,46 ₴</span>`;
    expect(readPromUaClientSliceFromHtml({ konkName: "balun", html })).toMatchObject({
      ok: false,
      code: "CART_REQUIRED",
    });
  });

  it("parses in-stock balun from cart", () => {
    const html = `<div data-analytics='{"clerk":{"price_original":"1.46"}}'></div>`;
    expect(
      readPromUaClientSliceFromHtml({
        konkName: "balun",
        html,
        cart: { quantity: 25, graphqlPrice: 1.46 },
      }),
    ).toEqual({ ok: true, stock: 25, price: 1.46 });
  });

  it("parses dojdevik OOS packs without cart", () => {
    const html = `
      <h1 data-qaid="product_name">Кульки (10 шт)</h1>
      <span data-qaid="product_price" data-qaprice="17">17 ₴</span>
      <li data-qaid="presence_data">Немає в наявності</li>
    `;
    expect(readPromUaClientSliceFromHtml({ konkName: "dojdevik", html })).toEqual({
      ok: true,
      stock: 0,
      price: 1.7,
    });
  });

  it("normalizes dojdevik packs to pieces", () => {
    const html = `
      <h1 data-qaid="product_name">Кульки (10 шт)</h1>
      <span data-qaid="product_price" data-qaprice="17">17 ₴</span>
      <li data-qaid="presence_data">Готово до відправки</li>
    `;
    const result = readPromUaClientSliceFromHtml({
      konkName: "dojdevik",
      html,
      cart: { quantity: 7, graphqlPrice: 17 },
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.stock).toBe(70);
      expect(result.price).toBe(1.7);
    }
  });

  it("rejects non-prom konk", () => {
    expect(readPromUaClientSliceFromHtml({ konkName: "air", html: "<html></html>" })).toMatchObject(
      { ok: false, code: "PARSE_FAILED" },
    );
  });
});
