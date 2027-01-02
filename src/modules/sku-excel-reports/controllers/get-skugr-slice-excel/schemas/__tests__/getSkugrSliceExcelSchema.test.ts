import { describe, expect, it } from "vitest";
import { getSkugrSliceExcelSchema } from "../getSkugrSliceExcelSchema.js";

const VALID_SKUGR_ID = "507f1f77bcf86cd799439011";

describe("getSkugrSliceExcelSchema", () => {
  it("parses valid skugr slice excel params", () => {
    const result = getSkugrSliceExcelSchema.safeParse({
      skugrId: VALID_SKUGR_ID,
      dateFrom: "2026-06-01",
      dateTo: "2026-06-02",
    });
    expect(result.success).toBe(true);
  });

  it("rejects inverted date range", () => {
    const result = getSkugrSliceExcelSchema.safeParse({
      skugrId: VALID_SKUGR_ID,
      dateFrom: "2026-06-10",
      dateTo: "2026-06-01",
    });
    expect(result.success).toBe(false);
  });

  it("accepts optional metrics", () => {
    const result = getSkugrSliceExcelSchema.safeParse({
      skugrId: VALID_SKUGR_ID,
      dateFrom: "2026-06-01",
      dateTo: "2026-06-02",
      metrics: ["stock"],
    });
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.metrics).toEqual(["stock"]);
  });

  it("accepts sortBy stock and sortOrder desc", () => {
    const result = getSkugrSliceExcelSchema.safeParse({
      skugrId: VALID_SKUGR_ID,
      dateFrom: "2026-06-01",
      dateTo: "2026-06-02",
      sortBy: "stock",
      sortOrder: "desc",
    });
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data).toMatchObject({ sortBy: "stock", sortOrder: "desc" });
  });

  it("rejects sales sortBy on stock excel", () => {
    const result = getSkugrSliceExcelSchema.safeParse({
      skugrId: VALID_SKUGR_ID,
      dateFrom: "2026-06-01",
      dateTo: "2026-06-02",
      sortBy: "sales",
    });
    expect(result.success).toBe(false);
  });
});
