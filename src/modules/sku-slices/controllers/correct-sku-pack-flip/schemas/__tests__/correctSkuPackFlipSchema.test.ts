import { describe, expect, it } from "vitest";
import { correctSkuPackFlipSchema } from "../correctSkuPackFlipSchema.js";

const SKU_ID = "507f1f77bcf86cd799439011";

describe("correctSkuPackFlipSchema", () => {
  it("parses skuId and anchorDates", () => {
    const result = correctSkuPackFlipSchema.safeParse({
      skuId: SKU_ID,
      anchorDates: ["2026-12-20", "2026-12-23"],
    });
    expect(result.success).toBe(true);
  });

  it("rejects empty anchors", () => {
    expect(correctSkuPackFlipSchema.safeParse({ skuId: SKU_ID, anchorDates: [] }).success).toBe(
      false,
    );
  });

  it("rejects invalid skuId and dates", () => {
    expect(
      correctSkuPackFlipSchema.safeParse({ skuId: "bad", anchorDates: ["2026-12-20"] }).success,
    ).toBe(false);
    expect(
      correctSkuPackFlipSchema.safeParse({ skuId: SKU_ID, anchorDates: ["20.12.2026"] }).success,
    ).toBe(false);
  });

  it("rejects extra fields", () => {
    expect(
      correctSkuPackFlipSchema.safeParse({
        skuId: SKU_ID,
        anchorDates: ["2026-12-20"],
        apply: true,
      }).success,
    ).toBe(false);
  });
});
