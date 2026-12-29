import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseBalun2027ProductHtml } from "../parseBalun2027ProductHtml.js";
import { BALUN2027_NEGATIVE_OUTCOME } from "../../balun2027-product-types/balun2027ProductInfo.js";

const FIXTURES_DIR = join(dirname(fileURLToPath(import.meta.url)), "../../../product-pages");

function readFixture(name: string): string {
  return readFileSync(join(FIXTURES_DIR, name), "utf8");
}

describe("parseBalun2027ProductHtml", () => {
  it("reads storefront qty including 100000, price and kod plate", () => {
    expect(parseBalun2027ProductHtml(readFixture("product-page-in-stock.txt"))).toEqual({
      stock: 100000,
      price: 25.32,
      title: 'Фольгована кулька цифра "0" срібна Balun 30" (76 см) 1 шт',
      artikul: "02372",
    });
  });

  it("uses sale price and limited stock", () => {
    expect(parseBalun2027ProductHtml(readFixture("product-page-sale.txt"))).toMatchObject({
      stock: 100000,
      price: 22.9,
      artikul: "11845",
    });
    expect(parseBalun2027ProductHtml(readFixture("product-page-limited-stock.txt"))).toMatchObject({
      stock: 189,
      price: 32.14,
      artikul: "02064",
    });
  });

  it("writes OOS stock 0 and keeps price", () => {
    expect(parseBalun2027ProductHtml(readFixture("product-page-oos.txt"))).toMatchObject({
      stock: 0,
      price: 80.51,
      artikul: "00789",
    });
  });

  it("returns -1/-1 when price cannot be parsed", () => {
    expect(
      parseBalun2027ProductHtml(`<div id="uid_product"><span class="avail" _count_avail="1"></span>
        <div class="block_price"><span class="price"><b is_money="">x</b></span></div></div>`),
    ).toEqual(BALUN2027_NEGATIVE_OUTCOME);
  });

  it("returns -1/-1 without product root or invalid html", () => {
    expect(parseBalun2027ProductHtml("")).toEqual(BALUN2027_NEGATIVE_OUTCOME);
    expect(parseBalun2027ProductHtml("<html></html>")).toEqual(BALUN2027_NEGATIVE_OUTCOME);
    expect(
      parseBalun2027ProductHtml(`<div id="uid_product"><span class="avail">x</span></div>`),
    ).toEqual(BALUN2027_NEGATIVE_OUTCOME);
  });
});
