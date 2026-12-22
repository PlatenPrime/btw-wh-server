import * as cheerio from "cheerio";
import { describe, expect, it } from "vitest";
import {
  extractPromUaCsrfToken,
  extractPromUaProductId,
  hasPromUaListingMarkup,
  isPromUaHtmlOutOfStock,
} from "./parsePromUaPage.js";

function wrapDoc(html: string) {
  const $ = cheerio.load(html);
  return {
    querySelector(sel: string) {
      const found = $(sel)[0];
      if (!found) return null;
      return {
        textContent: $(found).text(),
      };
    },
  };
}

describe("parsePromUaPage", () => {
  it("extracts product id from company site url", () => {
    expect(extractPromUaProductId("https://balun.com.ua/ua/p2892708059-x.html")).toBe("2892708059");
    expect(extractPromUaProductId("https://balun.com.ua/ua/catalog")).toBeUndefined();
  });

  it("detects OOS presence", () => {
    expect(
      isPromUaHtmlOutOfStock(wrapDoc(`<li data-qaid="presence_data">Немає в наявності</li>`)),
    ).toBe(true);
    expect(
      isPromUaHtmlOutOfStock(wrapDoc(`<li data-qaid="presence_data">Готово до відправки</li>`)),
    ).toBe(false);
  });

  it("reads csrf from meta then cookie", () => {
    expect(extractPromUaCsrfToken(`<meta name="csrf-token" content="abc">`, "")).toBe("abc");
    expect(extractPromUaCsrfToken("", "foo=1; csrf_token_company_site=tok")).toBe("tok");
  });

  it("reads csrf from html token fields", () => {
    expect(extractPromUaCsrfToken(`window.csrfToken = "tok2"`, "")).toBe("tok2");
  });

  it("detects listing markup", () => {
    expect(hasPromUaListingMarkup(wrapDoc(`<li data-qaid="product-block"></li>`))).toBe(true);
    expect(hasPromUaListingMarkup(wrapDoc(`<div></div>`))).toBe(false);
    expect(
      hasPromUaListingMarkup(
        wrapDoc(`<button data-qaid="buy-button" data-product-id="1"></button>`),
      ),
    ).toBe(true);
  });
});
