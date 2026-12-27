import { describe, expect, it } from "vitest";
import { indexGroupSliceCardsBySkuProductId } from "../indexGroupSliceCardsBySkuProductId.js";

describe("indexGroupSliceCardsBySkuProductId", () => {
  it("canonicalizes raw listing pid and keeps last card", () => {
    const map = indexGroupSliceCardsBySkuProductId("partymall", [
      {
        productId: "1064",
        title: "A",
        url: "https://partymall.ua/a",
        imageUrl: "https://partymall.ua/a.webp",
        stock: 4,
        price: 171.6,
      },
      { productId: "  ", title: "B", url: "u", imageUrl: "i", stock: 1, price: 1 },
      {
        productId: "1064",
        title: "A",
        url: "https://partymall.ua/a",
        imageUrl: "https://partymall.ua/a.webp",
        stock: 2,
        price: 170,
      },
    ]);
    expect(map.get("partymall-1064")).toEqual({ stock: 2, price: 170 });
    expect(map.size).toBe(1);
  });
});
