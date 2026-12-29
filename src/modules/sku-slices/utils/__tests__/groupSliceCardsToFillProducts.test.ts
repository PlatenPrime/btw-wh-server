import { describe, expect, it } from "vitest";
import { groupSliceCardsToFillProducts } from "../groupSliceCardsToFillProducts.js";

describe("groupSliceCardsToFillProducts", () => {
  it("keeps identity cards and skips incomplete ones", () => {
    const products = groupSliceCardsToFillProducts([
      {
        productId: "1064",
        title: "A",
        url: "https://partymall.ua/a",
        imageUrl: "https://partymall.ua/a.webp",
        stock: 4,
        price: 171.6,
        artikul: " ART-1 ",
      },
      {
        productId: "2",
        title: "",
        url: "https://partymall.ua/b",
        imageUrl: "https://partymall.ua/b.webp",
        stock: 1,
        price: 1,
      },
    ]);
    expect(products).toEqual([
      {
        productId: "1064",
        title: "A",
        url: "https://partymall.ua/a",
        imageUrl: "https://partymall.ua/a.webp",
        artikul: "ART-1",
      },
    ]);
  });
});
