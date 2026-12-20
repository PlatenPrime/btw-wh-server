import { describe, expect, it } from "vitest";
import { getBoxByIdSchema } from "../getBoxByIdSchema.js";

describe("getBoxByIdSchema", () => {
  it("accepts valid id", () => {
    expect(getBoxByIdSchema.safeParse({ id: "000000000000000000000000" }).success).toBe(true);
  });

  it("rejects invalid id", () => {
    expect(getBoxByIdSchema.safeParse({ id: "bad" }).success).toBe(false);
  });
});
