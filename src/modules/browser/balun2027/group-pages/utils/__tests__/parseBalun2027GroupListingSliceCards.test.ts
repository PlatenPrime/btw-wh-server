import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as cheerio from "cheerio";
import { describe, expect, it } from "vitest";
import { parseBalun2027GroupListingSliceCards } from "../parseBalun2027GroupListingSliceCards.js";
import { parseBalun2027GroupListingProducts } from "../parseBalun2027GroupListingProducts.js";

const FIXTURES_DIR = join(dirname(fileURLToPath(import.meta.url)), "../..");
const PAGE = "https://balun.ua/folgovani-kulky/kulky-cyfry/";

function readFixture(name: string): string {
  return readFileSync(join(FIXTURES_DIR, name), "utf8");
}

describe("parseBalun2027GroupListingSliceCards", () => {
  it("reads identity, artikul, sale-safe price and storefront max including 100000", () => {
    const $ = cheerio.load(readFixture("group-page-in-stock.txt"));
    const card = parseBalun2027GroupListingSliceCards($, PAGE).get("55518");
    expect(card).toEqual({
      productId: "55518",
      title: 'Фольгована кулька цифра "0" срібна Balun 30" (76 см) 1 шт',
      url: "https://balun.ua/folgovana-kulka-cyfra-0-sribna-balun-30-76-sm-1-sht-02372/",
      imageUrl: "https://balun.ua/media/108214f6-15eb-11ee-945b-00155dffa234.jpg",
      stock: 100000,
      price: 25.32,
      artikul: "02372",
    });
  });

  it("uses visible sale price, not price_multi old price", () => {
    const $ = cheerio.load(readFixture("group-page-sale.txt"));
    const card = parseBalun2027GroupListingSliceCards($, "https://balun.ua/action/autlet/").get(
      "57010",
    );
    expect(card?.price).toBe(22.9);
    expect(card?.stock).toBe(100000);
  });

  it("writes OOS stock 0 and keeps price", () => {
    const $ = cheerio.load(readFixture("group-page-oos.txt"));
    const card = parseBalun2027GroupListingSliceCards($, PAGE).get("54665");
    expect(card?.stock).toBe(0);
    expect(card?.price).toBe(80.51);
    expect(card?.artikul).toBe("00789");
  });

  it("writes limited storefront max as-is", () => {
    const $ = cheerio.load(readFixture("group-page-limited-stock.txt"));
    expect(parseBalun2027GroupListingSliceCards($, PAGE).get("55394")?.stock).toBe(1);
    const foil = cheerio.load(readFixture("group-page-pager-gap.txt"));
    expect(
      parseBalun2027GroupListingSliceCards(foil, "https://balun.ua/folgovani-kulky/").get("55282")
        ?.stock,
    ).toBe(189);
  });

  it("skips cards without identity fields", () => {
    const $ = cheerio.load(`<a class="item" product_id="1" href="/x/"><div class="h">T</div></a>`);
    expect(parseBalun2027GroupListingSliceCards($, PAGE).size).toBe(0);
  });

  it("treats Очікується text as OOS even without item_avail_2", () => {
    const $ = cheerio.load(`<a class="item" product_id="3" href="/oos/">
      <img data-src="o.jpg" alt="O" />
      <div class="h">O</div>
      <span class="inf">
        <span class="price"><b is_money="">11</b></span>
        <span class="avail_name">Очікується</span>
      </span>
    </a>`);
    expect(parseBalun2027GroupListingSliceCards($, PAGE).get("3")?.stock).toBe(0);
  });

  it("marks invalid max as -1 and unparsed price as -1", () => {
    const $ = cheerio.load(`<a class="item item_avail_1" product_id="4" href="/p4/">
      <img data-src="a.jpg" alt="A" />
      <div class="h">A</div>
      <span class="inf"><span class="price"><b is_money="">nope</b></span></span>
      <div class="to_cart"><input max="x" /></div>
    </a>`);
    expect(parseBalun2027GroupListingSliceCards($, PAGE).get("4")).toMatchObject({
      stock: -1,
      price: -1,
    });
  });

  it("marks unparsed in-stock qty as -1", () => {
    const $ = cheerio.load(`<a class="item item_avail_1" product_id="9" href="/p/">
      <img data-src="a.jpg" alt="A" />
      <div class="h">A</div>
      <span class="inf"><span class="price"><b is_money="">10</b></span></span>
    </a>`);
    expect(parseBalun2027GroupListingSliceCards($, PAGE).get("9")?.stock).toBe(-1);
  });
});

describe("parseBalun2027GroupListingProducts", () => {
  it("keeps fill identity and artikul without stock/price", () => {
    const $ = cheerio.load(readFixture("group-page-in-stock.txt"));
    const product = parseBalun2027GroupListingProducts($, PAGE).get("55518");
    expect(product).toEqual({
      productId: "55518",
      title: 'Фольгована кулька цифра "0" срібна Balun 30" (76 см) 1 шт',
      url: "https://balun.ua/folgovana-kulka-cyfra-0-sribna-balun-30-76-sm-1-sht-02372/",
      imageUrl: "https://balun.ua/media/108214f6-15eb-11ee-945b-00155dffa234.jpg",
      artikul: "02372",
    });
    expect(product).not.toHaveProperty("stock");
  });

  it("omits artikul when listing card has no Kod parameter", () => {
    const $ = cheerio.load(`<a class="item item_avail_1" product_id="8" href="/n/">
      <img data-src="n.jpg" alt="N" />
      <div class="h">N</div>
    </a>`);
    const product = parseBalun2027GroupListingProducts($, PAGE).get("8");
    expect(product).toMatchObject({ productId: "8", title: "N" });
    expect(product).not.toHaveProperty("artikul");
  });
});
