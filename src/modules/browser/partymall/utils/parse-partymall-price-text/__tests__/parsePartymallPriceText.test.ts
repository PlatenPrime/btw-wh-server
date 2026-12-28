import { describe, expect, it } from "vitest";
import { parsePartymallPriceText } from "../parsePartymallPriceText.js";

describe("parsePartymallPriceText", () => {
  it("parses plain and comma prices", () => {
    expect(parsePartymallPriceText("171.60 грн")).toBe(171.6);
    expect(parsePartymallPriceText("171,60 грн")).toBe(171.6);
  });

  it("parses thousand spaces including nbsp and thin space", () => {
    expect(parsePartymallPriceText("2 619.76 грн")).toBe(2619.76);
    expect(parsePartymallPriceText("2 619,76 грн")).toBe(2619.76);
    expect(parsePartymallPriceText("2\u00a0619.76 грн")).toBe(2619.76);
    expect(parsePartymallPriceText("2\u202f619.76 грн")).toBe(2619.76);
  });

  it("returns null for empty or non-numeric text", () => {
    expect(parsePartymallPriceText("")).toBeNull();
    expect(parsePartymallPriceText("грн")).toBeNull();
  });
});
