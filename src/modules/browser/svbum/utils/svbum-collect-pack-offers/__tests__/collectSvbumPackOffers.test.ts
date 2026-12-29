import * as cheerio from "cheerio";
import { describe, expect, it } from "vitest";
import { collectSvbumPackOffers } from "../collectSvbumPackOffers.js";

describe("collectSvbumPackOffers", () => {
  it("reads product-page option names and special prices", () => {
    const $ = cheerio.load(`
      <label>
        <input data-price="137.4950" data-special="94.4475" data-option-quantity="5" />
        <span class="product-option--name">упаковка (20шт)</span>
      </label>
      <label>
        <input data-price="572.4500" data-option-quantity="2" />
        <span class="product-option--name">упаковка (100шт)</span>
      </label>
    `);
    expect(collectSvbumPackOffers($("input"), $)).toEqual([
      { packSize: 20, qty: 5, packPrice: 94.4475 },
      { packSize: 100, qty: 2, packPrice: 572.45 },
    ]);
  });

  it("reads listing option-quantity names", () => {
    const $ = cheerio.load(`
      <label class="product-option-info">
        <input data-price="144.6000" data-option-quantity="7" />
        <span class="option-quantity--name">упаковка (10шт)</span>
      </label>
    `);
    expect(collectSvbumPackOffers($("input"), $)).toEqual([
      { packSize: 10, qty: 7, packPrice: 144.6 },
    ]);
  });

  it("defaults packSize to 1 when option name nodes are missing", () => {
    const $ = cheerio.load(`<label><input data-price="10" data-option-quantity="2" /></label>`);
    expect(collectSvbumPackOffers($("input"), $)).toEqual([{ packSize: 1, qty: 2, packPrice: 10 }]);
  });

  it("defaults packSize to 1 when name has no pack count", () => {
    const $ = cheerio.load(`
      <label>
        <input data-price="658.0000" data-option-quantity="100" />
        <span class="product-option--name">папір 1,5х2,25 м</span>
      </label>
    `);
    expect(collectSvbumPackOffers($("input"), $)).toEqual([
      { packSize: 1, qty: 100, packPrice: 658 },
    ]);
  });

  it("skips invalid qty or missing price", () => {
    const $ = cheerio.load(`
      <label>
        <input data-price="10" />
        <span class="product-option--name">упаковка (10шт)</span>
      </label>
      <label>
        <input data-price="10" data-option-quantity="-1" />
        <span class="product-option--name">упаковка (10шт)</span>
      </label>
      <label>
        <input data-price="10" data-option-quantity="1.5" />
        <span class="product-option--name">упаковка (10шт)</span>
      </label>
      <label>
        <input data-option-quantity="3" />
        <span class="product-option--name">упаковка (10шт)</span>
      </label>
      <label>
        <input data-price="20" data-option-quantity="4" />
        <span class="product-option--name">упаковка (10шт)</span>
      </label>
    `);
    expect(collectSvbumPackOffers($("input"), $)).toEqual([
      { packSize: 10, qty: 4, packPrice: 20 },
    ]);
  });
});
