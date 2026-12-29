import * as cheerio from "cheerio";
import { describe, expect, it } from "vitest";
import { parseSvbumOfferPrice } from "../parseSvbumOfferPrice.js";

describe("parseSvbumOfferPrice", () => {
  it("prefers data-special over data-price", () => {
    const $ = cheerio.load(`<input data-price="137.4950" data-special="94.4475" />`);
    expect(parseSvbumOfferPrice($("input"))).toBe(94.4475);
  });

  it("falls back to data-price", () => {
    const $ = cheerio.load(`<input data-price="144.6000" />`);
    expect(parseSvbumOfferPrice($("input"))).toBe(144.6);
  });

  it("returns null without price attrs", () => {
    const $ = cheerio.load(`<input />`);
    expect(parseSvbumOfferPrice($("input"))).toBeNull();
  });
});
