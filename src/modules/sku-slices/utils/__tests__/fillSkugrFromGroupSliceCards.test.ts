import { beforeEach, describe, expect, it } from "vitest";
import { Sku } from "../../../skus/models/Sku.js";
import { Skugr } from "../../../skugrs/models/Skugr.js";
import { fillSkugrFromGroupSliceCards } from "../fillSkugrFromGroupSliceCards.js";

describe("fillSkugrFromGroupSliceCards", () => {
  beforeEach(async () => {
    await Sku.deleteMany({});
    await Skugr.deleteMany({});
  });

  it("creates missing sku from listing cards and links the group", async () => {
    const skugr = await Skugr.create({
      konkName: "partymall",
      prodName: "pd",
      title: "G",
      url: "https://partymall.ua/g",
      skus: [],
    });

    await fillSkugrFromGroupSliceCards(skugr, [
      {
        productId: "1064",
        title: "Balloon",
        url: "https://partymall.ua/p-1064",
        imageUrl: "https://partymall.ua/i.webp",
        stock: 4,
        price: 171.6,
      },
    ]);

    const sku = await Sku.findOne({ productId: "partymall-1064" }).lean();
    expect(sku).toMatchObject({
      title: "Balloon",
      url: "https://partymall.ua/p-1064",
      imageUrl: "https://partymall.ua/i.webp",
    });
    const updated = await Skugr.findById(skugr._id).lean();
    expect(updated?.skus.map((id) => id.toString())).toContain(sku!._id.toString());
  });

  it("skips cards without identity fields", async () => {
    const skugr = await Skugr.create({
      konkName: "partymall",
      prodName: "pd",
      title: "G",
      url: "https://partymall.ua/g",
      skus: [],
    });
    await fillSkugrFromGroupSliceCards(skugr, [
      {
        productId: "1",
        title: "",
        url: "https://partymall.ua/p-1",
        imageUrl: "https://partymall.ua/i.webp",
        stock: 1,
        price: 1,
      },
    ]);
    expect(await Sku.countDocuments()).toBe(0);
  });
});
