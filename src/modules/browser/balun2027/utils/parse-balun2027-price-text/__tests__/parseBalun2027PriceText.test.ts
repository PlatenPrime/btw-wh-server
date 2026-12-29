import { describe, expect, it } from "vitest";
import { parseBalun2027PriceText } from "../parseBalun2027PriceText.js";

describe("parseBalun2027PriceText", () => {
  it("parses sale and integer prices", () => {
    expect(parseBalun2027PriceText("22.9")).toBe(22.9);
    expect(parseBalun2027PriceText("25.32")).toBe(25.32);
    expect(parseBalun2027PriceText(" 45,80 ")).toBe(45.8);
  });

  it("returns null for empty or invalid text", () => {
    expect(parseBalun2027PriceText(undefined)).toBeNull();
    expect(parseBalun2027PriceText("")).toBeNull();
    expect(parseBalun2027PriceText("abc")).toBeNull();
    expect(parseBalun2027PriceText("-1")).toBeNull();
  });
});
