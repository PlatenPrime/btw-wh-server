import { describe, expect, it } from "vitest";
import { updateBoxByIdSchema } from "../updateBoxByIdSchema.js";

describe("updateBoxByIdSchema", () => {
  it("accepts partial update", () => {
    const result = updateBoxByIdSchema.safeParse({
      id: "000000000000000000000000",
      quants: [12],
    });
    expect(result.success).toBe(true);
  });

  it("rejects invalid id", () => {
    const result = updateBoxByIdSchema.safeParse({
      id: "bad",
      quants: [12],
    });
    expect(result.success).toBe(false);
  });

  it("rejects invalid artikul", () => {
    const result = updateBoxByIdSchema.safeParse({
      id: "000000000000000000000000",
      artikul: "BAD",
    });
    expect(result.success).toBe(false);
  });
});
