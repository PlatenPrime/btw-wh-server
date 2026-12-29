import * as cheerio from "cheerio";
import { describe, expect, it } from "vitest";
import { parseSvbumPriceNew } from "../parseSvbumPriceNew.js";

describe("parseSvbumPriceNew", () => {
  it("returns null without .price-new", () => {
    const $ = cheerio.load(`<div class="price"></div>`);
    expect(parseSvbumPriceNew($(".price"))).toBeNull();
  });

  it("prefers data-special", () => {
    const $ = cheerio.load(
      `<div class="price"><span class="price-new"><span data-special="29.2500">29.25</span></span></div>`,
    );
    expect(parseSvbumPriceNew($(".price"))).toBe(29.25);
  });

  it("falls back to data-price", () => {
    const $ = cheerio.load(
      `<div class="price"><span class="price-new"><span data-price="11.3000">11.30</span></span></div>`,
    );
    expect(parseSvbumPriceNew($(".price"))).toBe(11.3);
  });

  it("returns null when price-new has no numeric attrs", () => {
    const $ = cheerio.load(`<div class="price"><span class="price-new">x</span></div>`);
    expect(parseSvbumPriceNew($(".price"))).toBeNull();
  });
});
