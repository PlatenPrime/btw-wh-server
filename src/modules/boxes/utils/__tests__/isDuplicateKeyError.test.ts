import { describe, expect, it } from "vitest";
import { isDuplicateKeyError } from "../isDuplicateKeyError.js";

describe("isDuplicateKeyError", () => {
  it("returns true for mongo duplicate key error", () => {
    expect(isDuplicateKeyError({ code: 11000 })).toBe(true);
  });

  it("returns false for other errors", () => {
    expect(isDuplicateKeyError(new Error("fail"))).toBe(false);
    expect(isDuplicateKeyError(null)).toBe(false);
    expect(isDuplicateKeyError("11000")).toBe(false);
    expect(isDuplicateKeyError({ code: 1 })).toBe(false);
  });
});
