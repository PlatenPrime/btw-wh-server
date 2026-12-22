import { describe, expect, it } from "vitest";
import { parsePromUaHtmlProductPrice } from "../parsePromUaHtmlProductPrice.js";

describe("parsePromUaHtmlProductPrice", () => {
  it("reads data-qaprice", () => {
    expect(
      parsePromUaHtmlProductPrice(
        `<span data-qaid="product_price" data-qaprice="6.58">6,58 ₴</span>`,
      ),
    ).toBe(6.58);
  });

  it("falls back to text when attr is empty", () => {
    expect(parsePromUaHtmlProductPrice(`<span data-qaid="product_price">12,34 ₴</span>`)).toBe(
      12.34,
    );
  });

  it("returns undefined for empty html or missing node", () => {
    expect(parsePromUaHtmlProductPrice("")).toBeUndefined();
    expect(parsePromUaHtmlProductPrice(null as unknown as string)).toBeUndefined();
    expect(parsePromUaHtmlProductPrice("<div></div>")).toBeUndefined();
    expect(
      parsePromUaHtmlProductPrice(`<span data-qaid="product_price">abc</span>`),
    ).toBeUndefined();
  });
});
