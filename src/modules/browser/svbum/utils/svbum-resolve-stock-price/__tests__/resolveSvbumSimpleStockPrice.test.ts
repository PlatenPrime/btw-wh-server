import { describe, expect, it } from "vitest";
import { SVBUM_STOCK_PRICE_NEGATIVE } from "../resolveSvbumPackStockPrice.js";
import { resolveSvbumSimpleStockPrice } from "../resolveSvbumSimpleStockPrice.js";

describe("resolveSvbumSimpleStockPrice", () => {
  it("returns -1,-1 for invalid qty or price", () => {
    expect(resolveSvbumSimpleStockPrice({ qty: null, unitPrice: 10, title: "X" })).toEqual(
      SVBUM_STOCK_PRICE_NEGATIVE,
    );
    expect(resolveSvbumSimpleStockPrice({ qty: -1, unitPrice: 10, title: "X" })).toEqual(
      SVBUM_STOCK_PRICE_NEGATIVE,
    );
    expect(resolveSvbumSimpleStockPrice({ qty: 1.5, unitPrice: 10, title: "X" })).toEqual(
      SVBUM_STOCK_PRICE_NEGATIVE,
    );
    expect(resolveSvbumSimpleStockPrice({ qty: 2, unitPrice: null, title: "X" })).toEqual(
      SVBUM_STOCK_PRICE_NEGATIVE,
    );
    expect(resolveSvbumSimpleStockPrice({ qty: 2, unitPrice: Number.NaN, title: "X" })).toEqual(
      SVBUM_STOCK_PRICE_NEGATIVE,
    );
  });

  it("keeps unit qty and price without pack in title", () => {
    expect(
      resolveSvbumSimpleStockPrice({
        qty: 40,
        unitPrice: 11.3,
        title: 'Фольгована кулька серце 18"',
      }),
    ).toEqual({ stock: 40, price: 11.3 });
  });

  it("converts title pack count to pieces", () => {
    expect(
      resolveSvbumSimpleStockPrice({
        qty: 20,
        unitPrice: 131.1,
        title: 'Набір фольгованих куль "Ведмедик Love" 5 шт Китай',
      }),
    ).toEqual({ stock: 100, price: 26.22 });
  });

  it("keeps zero stock", () => {
    expect(resolveSvbumSimpleStockPrice({ qty: 0, unitPrice: 29.25, title: "OOS" })).toEqual({
      stock: 0,
      price: 29.25,
    });
  });
});
