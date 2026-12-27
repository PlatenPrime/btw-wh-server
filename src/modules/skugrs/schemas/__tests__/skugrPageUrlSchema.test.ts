import { describe, expect, it } from "vitest";
import { skugrPageUrlSchema } from "../skugrPageUrlSchema.js";

describe("skugrPageUrlSchema", () => {
  it("accepts empty string", () => {
    expect(skugrPageUrlSchema.safeParse("").success).toBe(true);
  });

  it("accepts absolute url", () => {
    expect(skugrPageUrlSchema.safeParse("https://k1.com/page").success).toBe(true);
  });

  it("rejects non-url", () => {
    expect(skugrPageUrlSchema.safeParse("not-a-url").success).toBe(false);
  });
});
