import { describe, expect, it } from "vitest";
import { getBoxByBarcodeSchema } from "../getBoxByBarcodeSchema.js";

describe("getBoxByBarcodeSchema", () => {
  it("accepts barcode", () => {
    const result = getBoxByBarcodeSchema.safeParse({ barcode: "111" });
    expect(result.success).toBe(true);
  });

  it("rejects empty barcode", () => {
    expect(getBoxByBarcodeSchema.safeParse({ barcode: "  " }).success).toBe(false);
  });
});
