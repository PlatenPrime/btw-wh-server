import { describe, expect, it } from "vitest";
import { getBoxesByArtikulSchema } from "../getBoxesByArtikulSchema.js";

describe("getBoxesByArtikulSchema", () => {
  it("accepts valid artikul", () => {
    expect(getBoxesByArtikulSchema.safeParse({ artikul: "1234-5678" }).success).toBe(true);
  });

  it("rejects invalid artikul", () => {
    expect(getBoxesByArtikulSchema.safeParse({ artikul: "ART" }).success).toBe(false);
  });
});
