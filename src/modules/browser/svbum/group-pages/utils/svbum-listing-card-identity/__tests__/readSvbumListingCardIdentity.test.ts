import * as cheerio from "cheerio";
import { describe, expect, it } from "vitest";
import { readSvbumListingCardIdentity } from "../readSvbumListingCardIdentity.js";

const BASE = "https://sviatobum.ua/povitryani-kuli";

function cardHtml(inner: string): string {
  return `<div class="product-thumb">${inner}</div>`;
}

describe("readSvbumListingCardIdentity", () => {
  it("reads id, title, absolute url and image", () => {
    const $ = cheerio.load(
      cardHtml(`
        <div class="image"><img src="/image/a.webp" alt="Alt" /></div>
        <div class="product-title"><a href="/p/item">Title A</a></div>
        <button data-p_id="10314">Купити</button>
      `),
    );
    expect(readSvbumListingCardIdentity($(".product-thumb"), BASE)).toEqual({
      productId: "10314",
      title: "Title A",
      url: "https://sviatobum.ua/p/item",
      imageUrl: "https://sviatobum.ua/image/a.webp",
    });
  });

  it("falls back to img title when link text and alt are empty", () => {
    const $ = cheerio.load(
      cardHtml(`
        <div class="image"><img src="https://sviatobum.ua/img/a.webp" alt="" title="From title" /></div>
        <div class="product-title"><a href="https://sviatobum.ua/p/1"></a></div>
        <button data-p_id="1">Купити</button>
      `),
    );
    expect(readSvbumListingCardIdentity($(".product-thumb"), BASE)?.title).toBe("From title");
  });

  it("falls back to img alt/title when link text is empty", () => {
    const $ = cheerio.load(
      cardHtml(`
        <div class="image"><img src="https://sviatobum.ua/img/a.webp" alt="From alt" /></div>
        <div class="product-title"><a href="https://sviatobum.ua/p/1"></a></div>
        <button data-p_id="1">Купити</button>
      `),
    );
    expect(readSvbumListingCardIdentity($(".product-thumb"), BASE)?.title).toBe("From alt");
  });

  it("keeps absolute image src when resolve fails", () => {
    const $ = cheerio.load(
      cardHtml(`
        <div class="image"><img src="https://cdn.example/a.webp" alt="A" /></div>
        <div class="product-title"><a href="https://sviatobum.ua/p/1">A</a></div>
        <button data-p_id="1">Купити</button>
      `),
    );
    expect(readSvbumListingCardIdentity($(".product-thumb"), BASE)?.imageUrl).toBe(
      "https://cdn.example/a.webp",
    );
  });

  it("returns null without id, url, title or image", () => {
    const missingId = cheerio.load(
      cardHtml(`
        <div class="image"><img src="/a.webp" alt="A" /></div>
        <div class="product-title"><a href="/p/1">A</a></div>
        <button>Купити</button>
      `),
    );
    expect(readSvbumListingCardIdentity(missingId(".product-thumb"), BASE)).toBeNull();

    const missingUrl = cheerio.load(
      cardHtml(`
        <div class="image"><img src="/a.webp" alt="A" /></div>
        <div class="product-title"><a href="">A</a></div>
        <button data-p_id="1">Купити</button>
      `),
    );
    expect(readSvbumListingCardIdentity(missingUrl(".product-thumb"), BASE)).toBeNull();

    const missingTitle = cheerio.load(
      cardHtml(`
        <div class="image"><img src="/a.webp" alt="" /></div>
        <div class="product-title"><a href="/p/1"></a></div>
        <button data-p_id="1">Купити</button>
      `),
    );
    expect(readSvbumListingCardIdentity(missingTitle(".product-thumb"), BASE)).toBeNull();

    const missingImage = cheerio.load(
      cardHtml(`
        <div class="image"><img src="" alt="A" /></div>
        <div class="product-title"><a href="/p/1">A</a></div>
        <button data-p_id="1">Купити</button>
      `),
    );
    expect(readSvbumListingCardIdentity(missingImage(".product-thumb"), BASE)).toBeNull();
  });

  it("returns null for relative image that cannot be resolved against invalid base", () => {
    const $ = cheerio.load(
      cardHtml(`
        <div class="image"><img src="/a.webp" alt="A" /></div>
        <div class="product-title"><a href="https://sviatobum.ua/p/1">A</a></div>
        <button data-p_id="1">Купити</button>
      `),
    );
    expect(readSvbumListingCardIdentity($(".product-thumb"), "not-a-url")).toBeNull();
  });
});
