import { describe, expect, it } from "vitest";
import { putClientSkuSliceSchema } from "../putClientSkuSliceSchema.js";

describe("putClientSkuSliceSchema", () => {
  const valid = {
    konkName: "air",
    skuId: "507f1f77bcf86cd799439011",
    sourceUrl: "https://air.example/p1-x.html",
    html: "<html>ok</html>",
    cart: { quantity: 4, graphqlPrice: 1.2 },
  };

  it("accepts Prom payload with cart", () => {
    expect(putClientSkuSliceSchema.safeParse(valid).success).toBe(true);
  });

  it("accepts payload without cart", () => {
    const { cart: _cart, ...rest } = valid;
    expect(putClientSkuSliceSchema.safeParse(rest).success).toBe(true);
  });

  it("rejects unsupported konk", () => {
    expect(putClientSkuSliceSchema.safeParse({ ...valid, konkName: "yumi" }).success).toBe(false);
    expect(putClientSkuSliceSchema.safeParse({ ...valid, konkName: "balun" }).success).toBe(false);
  });

  it("rejects negative cart quantity", () => {
    expect(
      putClientSkuSliceSchema.safeParse({
        ...valid,
        cart: { quantity: -1, graphqlPrice: 1 },
      }).success,
    ).toBe(false);
  });

  it("accepts null graphqlPrice", () => {
    expect(
      putClientSkuSliceSchema.safeParse({
        ...valid,
        cart: { quantity: 0, graphqlPrice: null },
      }).success,
    ).toBe(true);
  });

  it("accepts optional YYYY-MM-DD date", () => {
    const result = putClientSkuSliceSchema.safeParse({ ...valid, date: "2026-07-26" });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.date?.toISOString()).toBe("2026-07-26T00:00:00.000Z");
    }
  });

  it("rejects invalid date", () => {
    expect(putClientSkuSliceSchema.safeParse({ ...valid, date: "26.07.2026" }).success).toBe(false);
  });

  it("accepts optional httpStatus", () => {
    expect(putClientSkuSliceSchema.safeParse({ ...valid, httpStatus: 404 }).success).toBe(true);
  });
});
