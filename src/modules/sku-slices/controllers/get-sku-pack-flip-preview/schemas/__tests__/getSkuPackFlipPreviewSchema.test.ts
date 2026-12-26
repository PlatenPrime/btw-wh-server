import { describe, expect, it } from "vitest";
import { getSkuPackFlipPreviewSchema } from "../getSkuPackFlipPreviewSchema.js";

const SKU_ID = "507f1f77bcf86cd799439011";

describe("getSkuPackFlipPreviewSchema", () => {
  it("parses optional window and comma-separated anchors", () => {
    const result = getSkuPackFlipPreviewSchema.safeParse({
      skuId: SKU_ID,
      dateFrom: "2026-12-20",
      dateTo: "2026-12-24",
      anchorDates: "2026-12-20, 2026-12-23",
    });
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.anchorDates).toEqual(["2026-12-20", "2026-12-23"]);
  });

  it("accepts sku-only preview", () => {
    const result = getSkuPackFlipPreviewSchema.safeParse({ skuId: SKU_ID });
    expect(result.success).toBe(true);
  });

  it("rejects invalid skuId", () => {
    expect(getSkuPackFlipPreviewSchema.safeParse({ skuId: "bad" }).success).toBe(false);
  });

  it("rejects inverted window", () => {
    expect(
      getSkuPackFlipPreviewSchema.safeParse({
        skuId: SKU_ID,
        dateFrom: "2026-12-24",
        dateTo: "2026-12-20",
      }).success,
    ).toBe(false);
  });

  it("parses repeated anchorDates query values", () => {
    const result = getSkuPackFlipPreviewSchema.safeParse({
      skuId: SKU_ID,
      anchorDates: ["2026-12-20", "2026-12-23"],
    });
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.anchorDates).toEqual(["2026-12-20", "2026-12-23"]);
  });

  it("treats blank anchorDates as omitted", () => {
    const result = getSkuPackFlipPreviewSchema.safeParse({ skuId: SKU_ID, anchorDates: "" });
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.anchorDates).toBeUndefined();
  });

  it("rejects invalid anchor date", () => {
    expect(
      getSkuPackFlipPreviewSchema.safeParse({
        skuId: SKU_ID,
        anchorDates: "20.12.2026",
      }).success,
    ).toBe(false);
  });
});
