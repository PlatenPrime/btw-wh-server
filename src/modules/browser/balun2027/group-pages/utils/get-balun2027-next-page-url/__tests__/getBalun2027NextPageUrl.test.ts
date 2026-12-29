import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as cheerio from "cheerio";
import { describe, expect, it } from "vitest";
import { getBalun2027NextPageUrl } from "../getBalun2027NextPageUrl.js";

const FIXTURES_DIR = join(dirname(fileURLToPath(import.meta.url)), "../../..");
const PAGE1 = "https://balun.ua/folgovani-kulky/";
const PAGE2 = "https://balun.ua/folgovani-kulky/?page=2";
const LAST = "https://balun.ua/folgovani-kulky/kulky-cyfry/?page=9";

describe("getBalun2027NextPageUrl", () => {
  it("uses current+1 through truncated pager gap", () => {
    const html = readFileSync(join(FIXTURES_DIR, "group-page-pager-gap.txt"), "utf8");
    const $ = cheerio.load(html);
    expect(getBalun2027NextPageUrl($, PAGE1)).toBe(PAGE2);
  });

  it("stops on last pager page", () => {
    const html = readFileSync(join(FIXTURES_DIR, "group-page-oos.txt"), "utf8");
    const $ = cheerio.load(html);
    expect(getBalun2027NextPageUrl($, LAST)).toBeNull();
  });

  it("returns null without pager", () => {
    const $ = cheerio.load("<html><body></body></html>");
    expect(getBalun2027NextPageUrl($, PAGE1)).toBeNull();
  });

  it("returns null for invalid current url", () => {
    const $ = cheerio.load(`<div id="uid_pager"><a href="/g/?page=2">2</a></div>`);
    expect(getBalun2027NextPageUrl($, "not-a-url")).toBeNull();
  });

  it("returns null for invalid current page param", () => {
    const $ = cheerio.load(`<div id="uid_pager"><a href="/g/?page=2">2</a></div>`);
    expect(getBalun2027NextPageUrl($, "https://balun.ua/g/?page=0")).toBeNull();
  });

  it("keeps existing query params when building next page", () => {
    const $ = cheerio.load(
      `<div id="uid_pager"><a href="/g/">1</a><a href="/g/?page=3">3</a></div>`,
    );
    expect(getBalun2027NextPageUrl($, "https://balun.ua/g/?sort=price")).toBe(
      "https://balun.ua/g/?sort=price&page=2",
    );
  });
});
