import { describe, expect, it } from "vitest";
import { createSkugrSchema } from "../createSkugrSchema.js";

const base = {
  konkName: "k1",
  prodName: "p1",
  title: "G",
  url: "https://k1.com/g",
};

describe("createSkugrSchema", () => {
  it("defaults pageUrl to empty string", () => {
    const parsed = createSkugrSchema.safeParse(base);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.pageUrl).toBe("");
  });

  it("accepts pageUrl", () => {
    const parsed = createSkugrSchema.safeParse({
      ...base,
      pageUrl: "https://k1.com/page",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.pageUrl).toBe("https://k1.com/page");
  });

  it("rejects invalid pageUrl", () => {
    const parsed = createSkugrSchema.safeParse({ ...base, pageUrl: "nope" });
    expect(parsed.success).toBe(false);
  });
});
