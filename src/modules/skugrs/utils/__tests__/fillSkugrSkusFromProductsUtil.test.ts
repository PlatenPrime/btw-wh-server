import { describe, expect, it } from "vitest";
import { NEWSKU_PROD_NAME } from "../../../skus/constants/newskuProdName.js";
import { Sku } from "../../../skus/models/Sku.js";
import { Skugr } from "../../models/Skugr.js";
import { fillSkugrSkusFromProductsUtil } from "../fillSkugrSkusFromProductsUtil.js";

describe("fillSkugrSkusFromProductsUtil", () => {
  it("returns empty stats when products array is empty", async () => {
    const skugr = await Skugr.create({
      konkName: "yumi",
      prodName: "acme",
      title: "Group",
      url: "https://yumi.example/group",
      skus: [],
    });

    const result = await fillSkugrSkusFromProductsUtil(skugr, []);
    expect(result).not.toBeNull();
    expect(result!.stats.fetched).toBe(0);
    expect(result!.stats.created).toBe(0);
    expect(result!.stats.updatedUrl).toBe(0);
    expect(await Sku.countDocuments()).toBe(0);
  });

  it("skips rows without productId", async () => {
    const skugr = await Skugr.create({
      konkName: "yumi",
      prodName: NEWSKU_PROD_NAME,
      title: "Group",
      url: "https://yumi.example/group",
      skus: [],
    });

    const result = await fillSkugrSkusFromProductsUtil(skugr, [
      {
        title: "No pid",
        url: "https://yumi.example/x",
        imageUrl: "https://cdn.example/x.jpg",
        productId: "  ",
      },
    ]);

    expect(result!.stats.skippedNoProductId).toBe(1);
    expect(result!.stats.created).toBe(0);
  });

  it("rewrites url when productId and artikul match and does not create a second sku", async () => {
    const existing = await Sku.create({
      konkName: "yumin",
      prodName: "acme",
      productId: "yumin-101",
      artikul: "G90-001",
      title: "Keep title",
      url: "https://yumi.market/gemar-bilii",
      imageUrl: "https://cdn.example/old.jpg",
    });
    const skugr = await Skugr.create({
      konkName: "yumin",
      prodName: "acme",
      title: "Group",
      url: "https://yumi.market/group",
      skus: [],
    });

    const result = await fillSkugrSkusFromProductsUtil(skugr, [
      {
        title: "New title",
        url: "https://yumi.market/gemar-bilyy",
        imageUrl: "https://cdn.example/new.jpg",
        productId: "101",
        artikul: " G90-001 ",
      },
    ]);

    expect(result!.stats.updatedUrl).toBe(1);
    expect(result!.stats.created).toBe(0);
    expect(result!.stats.linkedExisting).toBe(1);
    expect(result!.stats.skippedProductIdConflict).toBe(0);
    expect(await Sku.countDocuments()).toBe(1);

    const still = await Sku.findById(existing._id).lean();
    expect(still!.url).toBe("https://yumi.market/gemar-bilyy");
    expect(still!.title).toBe("Keep title");
    expect(still!.imageUrl).toBe("https://cdn.example/old.jpg");
    expect(still!.artikul).toBe("G90-001");
    expect(still!.productId).toBe("yumin-101");

    const refreshed = await Skugr.findById(skugr._id).lean();
    expect(refreshed!.skus.map(String)).toEqual([existing._id.toString()]);
  });

  it("rewrites url of a sku already in the group without duplicating membership", async () => {
    const existing = await Sku.create({
      konkName: "yumin",
      prodName: "acme",
      productId: "yumin-102",
      artikul: "G90-001",
      title: "Keep",
      url: "https://yumi.market/old-slug",
    });
    const skugr = await Skugr.create({
      konkName: "yumin",
      prodName: "acme",
      title: "Group",
      url: "https://yumi.market/group",
      skus: [existing._id],
    });

    const result = await fillSkugrSkusFromProductsUtil(skugr, [
      {
        title: "Listed",
        url: "https://yumi.market/new-slug",
        imageUrl: "https://cdn.example/n.jpg",
        productId: "102",
        artikul: "G90-001",
      },
    ]);

    expect(result!.stats.updatedUrl).toBe(1);
    expect(result!.stats.created).toBe(0);
    expect(result!.stats.linkedExisting).toBe(0);
    expect(result!.stats.skippedAlreadyInGroup).toBe(1);

    const refreshed = await Skugr.findById(skugr._id).lean();
    expect(refreshed!.skus.map(String)).toEqual([existing._id.toString()]);
    expect((await Sku.findById(existing._id).lean())!.url).toBe("https://yumi.market/new-slug");
  });

  it("does not rewrite url when artikul differs", async () => {
    const existing = await Sku.create({
      konkName: "yumin",
      prodName: "acme",
      productId: "yumin-103",
      artikul: "G90-001",
      title: "Keep",
      url: "https://yumi.market/old-art",
    });
    const skugr = await Skugr.create({
      konkName: "yumin",
      prodName: "acme",
      title: "Group",
      url: "https://yumi.market/group",
      skus: [],
    });

    const result = await fillSkugrSkusFromProductsUtil(skugr, [
      {
        title: "Other",
        url: "https://yumi.market/new-art",
        imageUrl: "https://cdn.example/n.jpg",
        productId: "103",
        artikul: "G90-002",
      },
    ]);

    expect(result!.stats.updatedUrl).toBe(0);
    expect(result!.stats.created).toBe(0);
    expect(result!.stats.linkedExisting).toBe(0);
    expect(result!.stats.skippedProductIdConflict).toBe(1);
    expect((await Sku.findById(existing._id).lean())!.url).toBe("https://yumi.market/old-art");
    expect((await Skugr.findById(skugr._id).lean())!.skus).toHaveLength(0);
  });

  it("does not rewrite url when stored artikul is empty", async () => {
    const existing = await Sku.create({
      konkName: "yumin",
      prodName: "acme",
      productId: "yumin-104",
      artikul: "",
      title: "Keep",
      url: "https://yumi.market/old-empty",
    });
    const skugr = await Skugr.create({
      konkName: "yumin",
      prodName: "acme",
      title: "Group",
      url: "https://yumi.market/group",
      skus: [],
    });

    const result = await fillSkugrSkusFromProductsUtil(skugr, [
      {
        title: "Listed",
        url: "https://yumi.market/new-empty",
        imageUrl: "https://cdn.example/n.jpg",
        productId: "104",
        artikul: "G90-001",
      },
    ]);

    expect(result!.stats.skippedProductIdConflict).toBe(1);
    expect(result!.stats.updatedUrl).toBe(0);
    expect(result!.stats.created).toBe(0);
    expect((await Sku.findById(existing._id).lean())!.url).toBe("https://yumi.market/old-empty");
  });

  it("does not rewrite url when incoming artikul is empty", async () => {
    const existing = await Sku.create({
      konkName: "yumin",
      prodName: "acme",
      productId: "yumin-105",
      artikul: "G90-001",
      title: "Keep",
      url: "https://yumi.market/old-in",
    });
    const skugr = await Skugr.create({
      konkName: "yumin",
      prodName: "acme",
      title: "Group",
      url: "https://yumi.market/group",
      skus: [],
    });

    const result = await fillSkugrSkusFromProductsUtil(skugr, [
      {
        title: "Listed",
        url: "https://yumi.market/new-in",
        imageUrl: "https://cdn.example/n.jpg",
        productId: "105",
      },
    ]);

    expect(result!.stats.skippedProductIdConflict).toBe(1);
    expect(result!.stats.updatedUrl).toBe(0);
    expect((await Sku.findById(existing._id).lean())!.url).toBe("https://yumi.market/old-in");
  });

  it("does not steal a url that already belongs to another sku", async () => {
    const target = await Sku.create({
      konkName: "yumin",
      prodName: "acme",
      productId: "yumin-106",
      artikul: "G90-001",
      title: "Target",
      url: "https://yumi.market/target-old",
    });
    const occupant = await Sku.create({
      konkName: "yumin",
      prodName: "acme",
      productId: "yumin-999",
      artikul: "OTHER",
      title: "Occupant",
      url: "https://yumi.market/taken-slug",
    });
    const skugr = await Skugr.create({
      konkName: "yumin",
      prodName: "acme",
      title: "Group",
      url: "https://yumi.market/group",
      skus: [],
    });

    const result = await fillSkugrSkusFromProductsUtil(skugr, [
      {
        title: "Listed",
        url: "https://yumi.market/taken-slug",
        imageUrl: "https://cdn.example/n.jpg",
        productId: "106",
        artikul: "G90-001",
      },
    ]);

    expect(result!.stats.updatedUrl).toBe(0);
    expect(result!.stats.created).toBe(0);
    expect(result!.stats.linkedExisting).toBe(0);
    expect(result!.stats.skippedProductIdConflict).toBe(1);
    expect((await Sku.findById(target._id).lean())!.url).toBe("https://yumi.market/target-old");
    expect((await Sku.findById(occupant._id).lean())!.url).toBe("https://yumi.market/taken-slug");
    expect((await Skugr.findById(skugr._id).lean())!.skus).toHaveLength(0);
  });

  it("updates url from a newsku group but does not link a sku with another prodName", async () => {
    const existing = await Sku.create({
      konkName: "yumin",
      prodName: "acme",
      productId: "yumin-107",
      artikul: "G90-001",
      title: "Real brand",
      url: "https://yumi.market/brand-old",
    });
    const skugr = await Skugr.create({
      konkName: "yumin",
      prodName: NEWSKU_PROD_NAME,
      title: "Novelties",
      url: "https://yumi.market/new",
      skus: [],
    });

    const result = await fillSkugrSkusFromProductsUtil(skugr, [
      {
        title: "Listed",
        url: "https://yumi.market/brand-new",
        imageUrl: "https://cdn.example/n.jpg",
        productId: "107",
        artikul: "G90-001",
      },
    ]);

    expect(result!.stats.updatedUrl).toBe(1);
    expect(result!.stats.linkedExisting).toBe(0);
    expect(result!.stats.skippedNonNewskuManufacturer).toBe(1);
    expect(result!.stats.created).toBe(0);

    const still = await Sku.findById(existing._id).lean();
    expect(still!.url).toBe("https://yumi.market/brand-new");
    expect(still!.prodName).toBe("acme");
    expect((await Skugr.findById(skugr._id).lean())!.skus).toHaveLength(0);
  });
});
