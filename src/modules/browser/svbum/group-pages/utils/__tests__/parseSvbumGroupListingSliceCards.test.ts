import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as cheerio from "cheerio";
import { describe, expect, it } from "vitest";
import { parseSvbumGroupListingSliceCards } from "../parseSvbumGroupListingSliceCards.js";

const BASE = "https://sviatobum.ua/povitryani-kuli";
const FIXTURES_DIR = join(dirname(fileURLToPath(import.meta.url)), "../..");

function listingHtml(cards: string): string {
  return `<html><body><ul class="row">${cards}</ul></body></html>`;
}

function identity(opts: {
  productId: string;
  href: string;
  title: string;
  imageSrc: string;
}): string {
  return `
    <div class="image"><img src="${opts.imageSrc}" alt="${opts.title}" /></div>
    <div class="product-title"><a href="${opts.href}">${opts.title}</a></div>
    <button data-p_id="${opts.productId}">Купити</button>
  `;
}

function simpleCard(opts: {
  productId: string;
  title: string;
  qty: string;
  price?: string;
  special?: string;
}): string {
  const priceSpan = opts.special
    ? `<span class="price-new"><span data-special="${opts.special}">${opts.special}</span></span>`
    : `<span class="price-new"><span data-price="${opts.price ?? "0"}">${opts.price ?? "0"}</span></span>`;
  return `<li class="product-layout"><div class="product-thumb">
    ${identity({
      productId: opts.productId,
      href: `https://sviatobum.ua/p/${opts.productId}`,
      title: opts.title,
      imageSrc: `https://sviatobum.ua/img/${opts.productId}.webp`,
    })}
    <div class="price">${priceSpan}</div>
    <input type="hidden" data-product-quantity="${opts.qty}" />
  </div></li>`;
}

function optionCard(opts: {
  productId: string;
  title: string;
  options: Array<{ name: string; qty: string; price: string; special?: string }>;
}): string {
  const radios = opts.options
    .map((option) => {
      const specialAttr = option.special !== undefined ? ` data-special="${option.special}"` : "";
      return `<div class="radio"><label>
        <input type="radio" data-price="${option.price}"${specialAttr} data-option-quantity="${option.qty}" />
        <span class="option-quantity--name">${option.name}</span>
      </label></div>`;
    })
    .join("");
  return `<li class="product-layout"><div class="product-thumb has-options">
    ${identity({
      productId: opts.productId,
      href: `https://sviatobum.ua/p/${opts.productId}`,
      title: opts.title,
      imageSrc: `https://sviatobum.ua/img/${opts.productId}.webp`,
    })}
    <div class="price"><span class="price-new"><span data-price="${opts.options[0]?.price ?? "0"}">x</span></span></div>
    <div class="options-category">${radios}</div>
  </div></li>`;
}

function readFixtureHtml(name: string): string {
  const raw = readFileSync(join(FIXTURES_DIR, name), "utf8");
  const idx = raw.indexOf("<!DOCTYPE");
  return idx >= 0 ? raw.slice(idx) : raw;
}

describe("parseSvbumGroupListingSliceCards", () => {
  it("parses simple in-stock card qty and price", () => {
    const $ = cheerio.load(
      listingHtml(
        simpleCard({
          productId: "10890",
          title: 'Фольгована кулька серце 18"',
          qty: "40",
          price: "11.3000",
        }),
      ),
    );
    expect(parseSvbumGroupListingSliceCards($, BASE).get("10890")).toMatchObject({
      productId: "10890",
      stock: 40,
      price: 11.3,
    });
  });

  it("uses data-special on simple sale card", () => {
    const $ = cheerio.load(
      listingHtml(
        simpleCard({
          productId: "1",
          title: "Sale balloon",
          qty: "1",
          price: "32.50",
          special: "29.2500",
        }),
      ),
    );
    expect(parseSvbumGroupListingSliceCards($, BASE).get("1")).toMatchObject({
      stock: 1,
      price: 29.25,
    });
  });

  it("converts title pack count on simple cards", () => {
    const $ = cheerio.load(
      listingHtml(
        simpleCard({
          productId: "10888",
          title: 'Набір фольгованих куль "Ведмедик Love" 5 шт Китай',
          qty: "20",
          price: "131.1000",
        }),
      ),
    );
    expect(parseSvbumGroupListingSliceCards($, BASE).get("10888")).toMatchObject({
      stock: 100,
      price: 26.22,
    });
  });

  it("uses option data-special when listing pack is on sale", () => {
    const $ = cheerio.load(
      listingHtml(
        optionCard({
          productId: "55",
          title: "Sale packs",
          options: [
            { name: "упаковка (20шт)", qty: "5", price: "137.4950", special: "94.4475" },
            { name: "упаковка (100шт)", qty: "2", price: "572.4500", special: "393.225" },
          ],
        }),
      ),
    );
    expect(parseSvbumGroupListingSliceCards($, BASE).get("55")).toMatchObject({
      stock: 300,
      price: 4.72,
    });
  });

  it("uses smallest pack unit price and sums pieces from all packs", () => {
    const $ = cheerio.load(
      listingHtml(
        optionCard({
          productId: "10881",
          title: 'Латексні кульки "Свято без правил"',
          options: [
            { name: "упаковка (10шт)", qty: "7", price: "144.6000" },
            { name: "упаковка (50шт)", qty: "4", price: "589.4000" },
          ],
        }),
      ),
    );
    expect(parseSvbumGroupListingSliceCards($, BASE).get("10881")).toMatchObject({
      stock: 270,
      price: 14.46,
    });
  });

  it("option radios with invalid qty do not fall back to displayed pack price", () => {
    const $ = cheerio.load(
      listingHtml(
        optionCard({
          productId: "77",
          title: "Broken packs",
          options: [{ name: "упаковка (10шт)", qty: "bad", price: "144.6000" }],
        }),
      ),
    );
    expect(parseSvbumGroupListingSliceCards($, BASE).get("77")).toMatchObject({
      stock: -1,
      price: -1,
    });
  });

  it("keeps identity and writes -1,-1 when qty/price cannot be parsed", () => {
    const $ = cheerio.load(
      listingHtml(`<li class="product-layout"><div class="product-thumb">
        ${identity({
          productId: "9",
          href: "https://sviatobum.ua/p/9",
          title: "Broken",
          imageSrc: "https://sviatobum.ua/img/9.webp",
        })}
      </div></li>`),
    );
    expect(parseSvbumGroupListingSliceCards($, BASE).get("9")).toMatchObject({
      productId: "9",
      title: "Broken",
      stock: -1,
      price: -1,
    });
  });

  it("skips cards without identity", () => {
    const $ = cheerio.load(
      listingHtml(`<li class="product-layout"><div class="product-thumb">
        <div class="image"><img src="" alt="" /></div>
        <div class="product-title"><a href="">X</a></div>
        <button>Купити</button>
        <input type="hidden" data-product-quantity="5" />
      </div></li>`),
    );
    expect(parseSvbumGroupListingSliceCards($, BASE).size).toBe(0);
  });

  it("parses group-page-1 fixture pack cards into pieces", () => {
    const $ = cheerio.load(readFixtureHtml("group-page-1.txt"));
    const result = parseSvbumGroupListingSliceCards(
      $,
      "https://sviatobum.ua/povitryani-kuli/lateksni-kulki/?ocf=F2S2V1646816252F6S2V1054752947",
    );
    expect(result.get("10314")).toMatchObject({
      productId: "10314",
      stock: 1100,
      price: 1.06,
    });
  });

  it("parses group-page-3 OOS simple card as stock 0", () => {
    const $ = cheerio.load(readFixtureHtml("group-page-3-last.txt"));
    const result = parseSvbumGroupListingSliceCards(
      $,
      "https://sviatobum.ua/povitryani-kuli/lateksni-kulki/?ocf=F2S2V1646816252F6S2V1054752947",
    );
    expect(result.get("4990")).toMatchObject({
      productId: "4990",
      stock: 0,
      price: 103.79,
    });
  });
});
