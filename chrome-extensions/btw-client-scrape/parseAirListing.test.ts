import * as cheerio from "cheerio";
import type { AnyNode } from "domhandler";
import { describe, expect, it } from "vitest";
import { isAirListingPayload, parseAirListingFromDocument } from "./parseAirListing.js";

const PAGE_URL = "https://air.example.test/ua/index.php?route=product/category&path=1";

function wrapNode($: cheerio.CheerioAPI, el: AnyNode) {
  const $el = $(el);
  return {
    getAttribute(name: string) {
      const value = $el.attr(name);
      return value === undefined ? null : value;
    },
    querySelector(sel: string) {
      const found = $el.find(sel)[0];
      return found ? wrapNode($, found) : null;
    },
    querySelectorAll(sel: string) {
      return $el
        .find(sel)
        .toArray()
        .map((node) => wrapNode($, node));
    },
    get textContent() {
      return $el.text();
    },
  };
}

function cheerioDocument(html: string) {
  const $ = cheerio.load(html);
  return {
    querySelector(sel: string) {
      const el = $(sel)[0];
      return el ? wrapNode($, el) : null;
    },
    querySelectorAll(sel: string) {
      return $(sel)
        .toArray()
        .map((node) => wrapNode($, node));
    },
  };
}

describe("parseAirListingFromDocument", () => {
  it("parses a listing card", () => {
    const html = `<!DOCTYPE html><html><body>
      <div class="row us-category-products">
        <div class="product-layout product-grid" data-pid="111">
          <div class="us-module-img">
            <a href="/ua/product/p111"><img src="https://air.example.test/a.jpg" alt="" /></a>
          </div>
          <div class="us-module-title"><a href="/ua/product/p111">Balloon 10</a></div>
        </div>
      </div>
    </body></html>`;

    const result = parseAirListingFromDocument(cheerioDocument(html), PAGE_URL);
    expect(result.hasListingMarkup).toBe(true);
    expect(result.products).toEqual([
      {
        productId: "111",
        title: "Balloon 10",
        url: "https://air.example.test/ua/product/p111",
        imageUrl: "https://air.example.test/a.jpg",
      },
    ]);
  });

  it("accepts listing payload shape", () => {
    expect(
      isAirListingPayload({
        products: [],
        nextPageUrl: null,
        hasListingMarkup: true,
      }),
    ).toBe(true);
    expect(isAirListingPayload({ products: [] })).toBe(false);
  });
});
