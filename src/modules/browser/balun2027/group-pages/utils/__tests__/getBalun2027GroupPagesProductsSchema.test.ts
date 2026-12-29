import { describe, expect, it } from "vitest";
import { getBalun2027GroupPagesProductsSchema } from "../getBalun2027GroupPagesProductsSchema.js";

describe("getBalun2027GroupPagesProductsSchema", () => {
  it("accepts groupUrl and optional maxPages", () => {
    const parsed = getBalun2027GroupPagesProductsSchema.parse({
      groupUrl: "https://balun.ua/folgovani-kulky/",
      maxPages: 49,
    });
    expect(parsed.maxPages).toBe(49);
  });

  it("rejects empty or invalid groupUrl", () => {
    expect(getBalun2027GroupPagesProductsSchema.safeParse({ groupUrl: "" }).success).toBe(false);
    expect(getBalun2027GroupPagesProductsSchema.safeParse({ groupUrl: "not-a-url" }).success).toBe(
      false,
    );
  });

  it("rejects maxPages outside 1–200", () => {
    expect(
      getBalun2027GroupPagesProductsSchema.safeParse({
        groupUrl: "https://balun.ua/g",
        maxPages: 0,
      }).success,
    ).toBe(false);
    expect(
      getBalun2027GroupPagesProductsSchema.safeParse({
        groupUrl: "https://balun.ua/g",
        maxPages: 201,
      }).success,
    ).toBe(false);
  });
});
