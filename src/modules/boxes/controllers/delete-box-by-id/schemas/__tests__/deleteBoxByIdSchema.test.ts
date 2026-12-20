import { describe, expect, it } from "vitest";
import { deleteBoxByIdSchema } from "../deleteBoxByIdSchema.js";

describe("deleteBoxByIdSchema", () => {
  it("accepts valid id", () => {
    expect(deleteBoxByIdSchema.safeParse({ id: "000000000000000000000000" }).success).toBe(true);
  });

  it("rejects invalid id", () => {
    expect(deleteBoxByIdSchema.safeParse({ id: "bad" }).success).toBe(false);
  });
});
