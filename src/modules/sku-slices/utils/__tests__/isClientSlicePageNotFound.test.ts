import { describe, expect, it } from "vitest";
import { isClientSlicePageNotFound, isHttpNotFoundStatus } from "../isClientSlicePageNotFound.js";

describe("isClientSlicePageNotFound", () => {
  it("treats HTTP 404/410 as missing page", () => {
    expect(isHttpNotFoundStatus(404)).toBe(true);
    expect(isHttpNotFoundStatus(410)).toBe(true);
    expect(
      isClientSlicePageNotFound({
        konkName: "dojdevik",
        html: "<html></html>",
        httpStatus: 404,
      }),
    ).toBe(true);
  });

  it("detects full Prom 404 HTML without a product card", () => {
    expect(
      isClientSlicePageNotFound({
        konkName: "dojdevik",
        html: `<html><body><div>Помилка 404</div><span data-qaid="presence_data">В наявності</span></body></html>`,
      }),
    ).toBe(true);
  });

  it("does not treat a live Prom card as 404", () => {
    expect(
      isClientSlicePageNotFound({
        konkName: "balun",
        html: `<span data-qaid="product_price">1 ₴</span><li data-qaid="presence_data">Готово до відправки</li>`,
      }),
    ).toBe(false);
  });

  it("does not treat slim 404 fragment without status as missing page", () => {
    expect(
      isClientSlicePageNotFound({
        konkName: "dojdevik",
        html: `<html><body><span class="b-product-gallery__state" data-qaid="presence_data">В наявності</span></body></html>`,
      }),
    ).toBe(false);
  });
});
