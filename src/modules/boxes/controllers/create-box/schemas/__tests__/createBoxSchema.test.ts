import { describe, expect, it } from "vitest";
import { createBoxSchema } from "../createBoxSchema.js";

describe("createBoxSchema", () => {
  it("accepts valid payload", () => {
    const result = createBoxSchema.safeParse({
      artikul: "1234-5678",
      barcodes: ["111"],
      quants: [10],
    });
    expect(result.success).toBe(true);
  });

  it("rejects invalid artikul", () => {
    const result = createBoxSchema.safeParse({
      artikul: "ART-1",
      barcodes: ["111"],
      quants: [10],
    });
    expect(result.success).toBe(false);
  });

  it("rejects missing barcodes", () => {
    const result = createBoxSchema.safeParse({
      artikul: "1234-5678",
      quants: [10],
    });
    expect(result.success).toBe(false);
  });
});
