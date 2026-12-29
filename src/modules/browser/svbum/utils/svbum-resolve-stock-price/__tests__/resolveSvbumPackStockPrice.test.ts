import { describe, expect, it } from "vitest";
import {
  resolveSvbumPackStockPrice,
  SVBUM_STOCK_PRICE_NEGATIVE,
} from "../resolveSvbumPackStockPrice.js";

describe("resolveSvbumPackStockPrice", () => {
  it("returns -1,-1 for empty or all-invalid offers", () => {
    expect(resolveSvbumPackStockPrice([])).toEqual(SVBUM_STOCK_PRICE_NEGATIVE);
    expect(
      resolveSvbumPackStockPrice([
        { packSize: 10, qty: -1, packPrice: 144.6 },
        { packSize: 0, qty: 1, packPrice: 10 },
        { packSize: 10, qty: 1.5, packPrice: 10 },
        { packSize: 10, qty: 1, packPrice: Number.NaN },
      ]),
    ).toEqual(SVBUM_STOCK_PRICE_NEGATIVE);
  });

  it("uses smallest pack unit price and sums pieces from all packs", () => {
    expect(
      resolveSvbumPackStockPrice([
        { packSize: 10, qty: 7, packPrice: 144.6 },
        { packSize: 50, qty: 4, packPrice: 589.4 },
      ]),
    ).toEqual({ stock: 270, price: 14.46 });
  });

  it("keeps first DOM offer when pack sizes are equal", () => {
    expect(
      resolveSvbumPackStockPrice([
        { packSize: 10, qty: 1, packPrice: 20 },
        { packSize: 10, qty: 2, packPrice: 30 },
      ]),
    ).toEqual({ stock: 30, price: 2 });
  });

  it("takes smallest-pack price even when that pack is OOS", () => {
    expect(
      resolveSvbumPackStockPrice([
        { packSize: 10, qty: 0, packPrice: 144.6 },
        { packSize: 50, qty: 4, packPrice: 589.4 },
      ]),
    ).toEqual({ stock: 200, price: 14.46 });
  });

  it("skips invalid offers and still resolves the rest", () => {
    expect(
      resolveSvbumPackStockPrice([
        { packSize: 10, qty: -1, packPrice: 1 },
        { packSize: 20, qty: 5, packPrice: 94.4475 },
      ]),
    ).toEqual({ stock: 100, price: 4.72 });
  });
});
