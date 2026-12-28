import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as cheerio from "cheerio";
import { describe, expect, it } from "vitest";
import { parsePartymallGroupListingProducts } from "../parsePartymallGroupListingProducts.js";

const BASE =
  "https://partymall.ua/vozdushnyje-shary/lateksnye-shary-145712766/kruglye-bez-risunka-145712629/belbal-1?ocf=F31S2V3127113339";

const FIXTURES_DIR = join(dirname(fileURLToPath(import.meta.url)), "../..");

function listingHtml(cards: string): string {
  return `<html><body><div class="ds-category-products">${cards}</div></body></html>`;
}

function card(opts: {
  productId: string;
  href: string;
  title: string;
  imageSrc: string;
  price?: string;
  stockHtml?: string;
}): string {
  const price =
    opts.price != null
      ? `<div class="ds-module-price"><div class="ds-price-new">${opts.price}</div></div>`
      : "";
  const stock = opts.stockHtml ?? "";
  return `<div class="ds-module-item product-layout" data-pid="${opts.productId}">
    <div class="ds-module-img-box">
      <img src="${opts.imageSrc}" alt="${opts.title}" title="${opts.title}" />
    </div>
    <a href="${opts.href}" class="ds-module-title">${opts.title}</a>
    ${price}
    ${stock}
  </div>`;
}

function readFixtureHtml(name: string): string {
  const raw = readFileSync(join(FIXTURES_DIR, name), "utf8");
  const idx = raw.indexOf("<!DOCTYPE");
  return idx >= 0 ? raw.slice(idx) : raw;
}

describe("parsePartymallGroupListingProducts", () => {
  it("parses product cards with id, title, url and image", () => {
    const html = listingHtml(
      card({
        productId: "1064",
        href: "/vozdushnyje-shary-item-a",
        title: "Balloon Set",
        imageSrc: "/image/a.webp",
      }),
    );
    const $ = cheerio.load(html);
    const result = parsePartymallGroupListingProducts($, BASE);

    expect(result.size).toBe(1);
    expect(result.get("1064")).toMatchObject({
      productId: "1064",
      title: "Balloon Set",
      url: "https://partymall.ua/vozdushnyje-shary-item-a",
      imageUrl: "https://partymall.ua/image/a.webp",
      stock: -1,
      price: -1,
    });
  });

  it("parses storefront pack price and stock from the card", () => {
    const html = listingHtml(
      card({
        productId: "1064",
        href: "/item",
        title: "Pack",
        imageSrc: "/image/p.webp",
        price: "171.60 грн",
        stockHtml: `<div class="ds-module-stock green-text">В наявності: <span>4</span></div>`,
      }),
    );
    const $ = cheerio.load(html);
    expect(parsePartymallGroupListingProducts($, BASE).get("1064")).toMatchObject({
      stock: 4,
      price: 171.6,
    });
  });

  it("uses sale ds-price-new and ignores old price", () => {
    const html = listingHtml(`<div class="ds-module-item" data-pid="1752">
      <div class="ds-module-img-box"><img src="/image/s.webp" alt="Sale" /></div>
      <a href="/sale" class="ds-module-title">Sale</a>
      <div class="ds-module-price">
        <div class="ds-price-old">150.80 грн</div>
        <div class="ds-price-new">120.64 грн</div>
      </div>
      <div class="ds-module-stock">В наявності: <span>1</span></div>
    </div>`);
    const $ = cheerio.load(html);
    expect(parsePartymallGroupListingProducts($, BASE).get("1752")).toMatchObject({
      stock: 1,
      price: 120.64,
    });
  });

  it("parses thousand-separated storefront price", () => {
    const html = listingHtml(
      card({
        productId: "2619",
        href: "/expensive",
        title: "Expensive",
        imageSrc: "/image/e.webp",
        price: "2 619.76 грн",
        stockHtml: `<div class="ds-module-stock green-text">В наявності: <span>3</span></div>`,
      }),
    );
    const $ = cheerio.load(html);
    expect(parsePartymallGroupListingProducts($, BASE).get("2619")).toMatchObject({
      stock: 3,
      price: 2619.76,
    });
  });

  it("ignores wholesale discount block and parses comma price", () => {
    const html = listingHtml(`<div class="ds-module-item" data-pid="88">
      <div class="ds-module-img-box"><img src="/image/w.webp" alt="Wholesale" /></div>
      <a href="/w" class="ds-module-title">Wholesale</a>
      <div class="ds-module-price"><div class="ds-price-new">171,60 грн</div></div>
      <div class="as-product-price-discount">150.00 грн</div>
      <div class="ds-module-stock">В наявності: <span>2</span></div>
    </div>`);
    const $ = cheerio.load(html);
    expect(parsePartymallGroupListingProducts($, BASE).get("88")).toMatchObject({
      stock: 2,
      price: 171.6,
    });
  });

  it("OOS without qty is stock 0", () => {
    const html = listingHtml(
      card({
        productId: "9",
        href: "/oos",
        title: "OOS",
        imageSrc: "/image/o.webp",
        price: "171.60 грн",
        stockHtml: `<div class="ds-module-stock">Немає в наявності</div>`,
      }),
    );
    const $ = cheerio.load(html);
    expect(parsePartymallGroupListingProducts($, BASE).get("9")).toMatchObject({
      stock: 0,
      price: 171.6,
    });
  });

  it("russian OOS and unparseable stock become 0 and -1", () => {
    const html = listingHtml(
      `${card({
        productId: "11",
        href: "/ru",
        title: "Ru",
        imageSrc: "/image/ru.webp",
        price: "10 грн",
        stockHtml: `<div class="ds-module-stock red-text">Нет в наличии</div>`,
      })}${card({
        productId: "12",
        href: "/unk",
        title: "Unk",
        imageSrc: "/image/unk.webp",
        price: "10 грн",
        stockHtml: `<div class="ds-module-stock">Очікується</div>`,
      })}`,
    );
    const $ = cheerio.load(html);
    const result = parsePartymallGroupListingProducts($, BASE);
    expect(result.get("11")).toMatchObject({ stock: 0, price: 10 });
    expect(result.get("12")).toMatchObject({ stock: -1, price: 10 });
  });

  it("skips data-pid=0000 header row", () => {
    const html = listingHtml(
      `${card({
        productId: "0000",
        href: "/header",
        title: "Header",
        imageSrc: "/image/h.webp",
      })}${card({
        productId: "1064",
        href: "/item",
        title: "Real",
        imageSrc: "/image/r.webp",
      })}`,
    );
    const $ = cheerio.load(html);
    const result = parsePartymallGroupListingProducts($, BASE);
    expect(result.size).toBe(1);
    expect(result.has("1064")).toBe(true);
  });

  it("decodes HTML entities in title", () => {
    const html = listingHtml(
      card({
        productId: "1",
        href: "https://partymall.ua/p/1",
        title: "Кульки 5&quot; пастель",
        imageSrc: "https://partymall.ua/img/1.webp",
      }),
    );
    const $ = cheerio.load(html);
    const result = parsePartymallGroupListingProducts($, BASE);
    expect(result.get("1")?.title).toBe('Кульки 5" пастель');
    expect(result.get("1")?.title).not.toContain("&quot;");
  });

  it("skugr1-page-1 fixture: 24 products, skips 0000", () => {
    const $ = cheerio.load(readFixtureHtml("skugr1-page-1.txt"));
    const result = parsePartymallGroupListingProducts($, BASE);
    expect(result.size).toBe(24);
    expect(result.has("0000")).toBe(false);
    expect(result.get("1064")).toMatchObject({
      productId: "1064",
      title: expect.stringContaining("Belbal"),
      stock: 4,
      price: 171.6,
    });
  });

  it("skugr2-page-2-last fixture: OOS cards keep price and stock 0", () => {
    const $ = cheerio.load(readFixtureHtml("skugr2-page-2-last.txt"));
    const result = parsePartymallGroupListingProducts(
      $,
      "https://partymall.ua/svjech-prazdn-chnyje/svjech-klass-chjesk-je",
    );
    const oos = [...result.values()].find((row) => row.stock === 0);
    expect(oos).toBeDefined();
    expect(oos!.price).toBeGreaterThan(0);
  });

  it("skugr1-page-2-last fixture: 1 product", () => {
    const $ = cheerio.load(readFixtureHtml("skugr1-page-2-last.txt"));
    const result = parsePartymallGroupListingProducts($, BASE);
    expect(result.size).toBe(1);
  });

  it("skugr2-page-3-404: empty, ignores sidebar widgets", () => {
    const $ = cheerio.load(readFixtureHtml("skugr2-page-3-404.txt"));
    const result = parsePartymallGroupListingProducts(
      $,
      "https://partymall.ua/svjech-prazdn-chnyje/svjech-klass-chjesk-je?ocf=F21S2V3896588435&page=3",
    );
    expect(result.size).toBe(0);
  });
});
