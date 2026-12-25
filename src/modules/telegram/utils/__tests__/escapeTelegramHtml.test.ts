import { describe, expect, it } from "vitest";
import { escapeTelegramHtml } from "../escapeTelegramHtml.js";

describe("escapeTelegramHtml", () => {
  it("escapes ampersand, less-than and greater-than", () => {
    expect(escapeTelegramHtml(`a & b < c > d`)).toBe("a &amp; b &lt; c &gt; d");
  });

  it("escapes ampersand before other entities", () => {
    expect(escapeTelegramHtml("&lt;")).toBe("&amp;lt;");
  });

  it("returns plain text unchanged", () => {
    expect(escapeTelegramHtml("hello")).toBe("hello");
  });
});
