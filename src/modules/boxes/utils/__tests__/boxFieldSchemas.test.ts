import { describe, expect, it } from "vitest";
import {
  boxArtikulSchema,
  boxBarcodeParamSchema,
  boxBarcodesSchema,
  boxIdSchema,
  boxQuantsSchema,
} from "../boxFieldSchemas.js";

describe("boxFieldSchemas", () => {
  it("accepts valid box id", () => {
    expect(boxIdSchema.safeParse("000000000000000000000000").success).toBe(true);
  });

  it("rejects invalid box id", () => {
    expect(boxIdSchema.safeParse("invalid").success).toBe(false);
  });

  it("accepts artikul in XXXX-XXXX format", () => {
    expect(boxArtikulSchema.safeParse("1234-5678").success).toBe(true);
  });

  it("rejects artikul with another format", () => {
    expect(boxArtikulSchema.safeParse("ART-001").success).toBe(false);
  });

  it("trims and accepts unique barcodes", () => {
    const result = boxBarcodesSchema.safeParse([" 111 ", "222"]);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual(["111", "222"]);
    }
  });

  it("rejects empty barcodes", () => {
    expect(boxBarcodesSchema.safeParse([]).success).toBe(false);
  });

  it("rejects blank barcode", () => {
    expect(boxBarcodesSchema.safeParse(["  "]).success).toBe(false);
  });

  it("rejects duplicate barcodes", () => {
    expect(boxBarcodesSchema.safeParse(["111", "111"]).success).toBe(false);
  });

  it("accepts unique positive quants", () => {
    expect(boxQuantsSchema.safeParse([10, 20]).success).toBe(true);
  });

  it("rejects empty quants", () => {
    expect(boxQuantsSchema.safeParse([]).success).toBe(false);
  });

  it("rejects non-positive quant", () => {
    expect(boxQuantsSchema.safeParse([0]).success).toBe(false);
  });

  it("rejects duplicate quants", () => {
    expect(boxQuantsSchema.safeParse([5, 5]).success).toBe(false);
  });

  it("trims barcode param", () => {
    const result = boxBarcodeParamSchema.safeParse("  abc  ");
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toBe("abc");
    }
  });

  it("rejects empty barcode param", () => {
    expect(boxBarcodeParamSchema.safeParse("   ").success).toBe(false);
  });
});
