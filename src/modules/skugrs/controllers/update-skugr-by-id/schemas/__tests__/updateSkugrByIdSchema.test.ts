import { describe, expect, it } from "vitest";
import { updateSkugrByIdSchema } from "../updateSkugrByIdSchema.js";

const id = "507f1f77bcf86cd799439011";

describe("updateSkugrByIdSchema", () => {
  it("accepts pageUrl url", () => {
    const parsed = updateSkugrByIdSchema.safeParse({
      id,
      pageUrl: "https://k1.com/page",
    });
    expect(parsed.success).toBe(true);
  });

  it("accepts empty pageUrl to clear", () => {
    const parsed = updateSkugrByIdSchema.safeParse({ id, pageUrl: "" });
    expect(parsed.success).toBe(true);
  });

  it("rejects invalid pageUrl", () => {
    const parsed = updateSkugrByIdSchema.safeParse({ id, pageUrl: "nope" });
    expect(parsed.success).toBe(false);
  });
});
