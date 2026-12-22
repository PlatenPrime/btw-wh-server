import { describe, expect, it } from "vitest";
import { isPromUaListingPageOfGroup } from "../isPromUaListingPageOfGroup.js";

const GROUP = "https://balun.com.ua/ua/g123-pastel?product_items_per_page=48";

describe("isPromUaListingPageOfGroup", () => {
  it("accepts the group url itself", () => {
    expect(isPromUaListingPageOfGroup(GROUP, GROUP)).toBe(true);
  });

  it("accepts /page_N of the same group", () => {
    expect(
      isPromUaListingPageOfGroup(
        "https://balun.com.ua/ua/g123-pastel/page_2?product_items_per_page=48",
        GROUP,
      ),
    ).toBe(true);
  });

  it("rejects a different path", () => {
    expect(isPromUaListingPageOfGroup("https://balun.com.ua/ua/p1-x.html", GROUP)).toBe(false);
  });

  it("rejects a different origin", () => {
    expect(
      isPromUaListingPageOfGroup(
        "https://dojdevik.com.ua/ua/g123-pastel?product_items_per_page=48",
        GROUP,
      ),
    ).toBe(false);
  });

  it("rejects missing group query", () => {
    expect(isPromUaListingPageOfGroup("https://balun.com.ua/ua/g123-pastel/page_2", GROUP)).toBe(
      false,
    );
  });

  it("returns false for invalid urls", () => {
    expect(isPromUaListingPageOfGroup("not-a-url", GROUP)).toBe(false);
  });
});
