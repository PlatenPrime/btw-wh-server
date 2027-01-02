import { describe, expect, it } from "vitest";
import { skuExcelSortBySchema, skuExcelSortOrderSchema } from "../skuExcelSortOrderSchema.js";

const sortBySchema = skuExcelSortBySchema(["sales", "revenue", "title"] as const);

describe("skuExcelSortOrderSchema", () => {
  it("accepts asc and desc", () => {
    expect(skuExcelSortOrderSchema.parse("asc")).toBe("asc");
    expect(skuExcelSortOrderSchema.parse("desc")).toBe("desc");
  });

  it("treats empty, null and undefined as undefined", () => {
    expect(skuExcelSortOrderSchema.parse("")).toBeUndefined();
    expect(skuExcelSortOrderSchema.parse(null)).toBeUndefined();
    expect(skuExcelSortOrderSchema.parse(undefined)).toBeUndefined();
  });

  it("rejects unknown order", () => {
    expect(skuExcelSortOrderSchema.safeParse("up").success).toBe(false);
  });
});

describe("skuExcelSortBySchema", () => {
  it("accepts allowed values and empty as undefined", () => {
    expect(sortBySchema.parse("sales")).toBe("sales");
    expect(sortBySchema.parse("")).toBeUndefined();
  });

  it("rejects unknown sortBy", () => {
    expect(sortBySchema.safeParse("price").success).toBe(false);
  });
});
