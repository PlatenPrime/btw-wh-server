import { describe, expect, it } from "vitest";
import { resolveBalun2027ImageUrl } from "../resolveBalun2027ImageUrl.js";

const PAGE = "https://balun.ua/folgovani-kulky/";

describe("resolveBalun2027ImageUrl", () => {
  it("builds media URL from filename data-src", () => {
    expect(resolveBalun2027ImageUrl("data:image/gif;base64,xx", "108214f6.jpg", PAGE)).toBe(
      "https://balun.ua/media/108214f6.jpg",
    );
  });

  it("keeps absolute data-src and path src", () => {
    expect(resolveBalun2027ImageUrl("", "https://cdn.example/a.jpg", PAGE)).toBe(
      "https://cdn.example/a.jpg",
    );
    expect(resolveBalun2027ImageUrl("/media/b.jpg", "", PAGE)).toBe("https://balun.ua/media/b.jpg");
  });

  it("normalizes protocol-relative src", () => {
    expect(resolveBalun2027ImageUrl("//cdn.example/a.jpg", "", PAGE)).toBe(
      "https://cdn.example/a.jpg",
    );
  });

  it("returns null without usable src", () => {
    expect(resolveBalun2027ImageUrl("data:image/gif;base64,xx", "", PAGE)).toBeNull();
    expect(resolveBalun2027ImageUrl(undefined, undefined, PAGE)).toBeNull();
  });
});
