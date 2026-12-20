import { describe, expect, it } from "vitest";
import { getBoxesQuerySchema } from "../getBoxesSchema.js";

describe("getBoxesQuerySchema", () => {
  it("applies defaults", () => {
    const result = getBoxesQuerySchema.safeParse({});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({ page: 1, limit: 10, search: "" });
    }
  });

  it("parses page limit and search", () => {
    const result = getBoxesQuerySchema.safeParse({
      page: "2",
      limit: "5",
      search: "111",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({ page: 2, limit: 5, search: "111" });
    }
  });

  it("rejects non-positive page", () => {
    expect(getBoxesQuerySchema.safeParse({ page: "0" }).success).toBe(false);
  });

  it("rejects limit above 100", () => {
    expect(getBoxesQuerySchema.safeParse({ limit: "101" }).success).toBe(false);
  });
});
