import { describe, expect, it } from "vitest";
import {
  INACTIVE_COMPETITOR_CODE,
  InactiveCompetitorError,
  isInactiveCompetitorError,
  throwIfInactiveCompetitor,
} from "../inactiveCompetitorError.js";

describe("InactiveCompetitorError", () => {
  it("carries code and konkName", () => {
    const err = new InactiveCompetitorError("balun");
    expect(err.code).toBe(INACTIVE_COMPETITOR_CODE);
    expect(err.konkName).toBe("balun");
    expect(err.message).toContain("balun");
    expect(isInactiveCompetitorError(err)).toBe(true);
    expect(isInactiveCompetitorError(new Error("x"))).toBe(false);
  });

  it("throws only for inactive konks", () => {
    expect(() => throwIfInactiveCompetitor("air")).not.toThrow();
    expect(() => throwIfInactiveCompetitor("yumi")).not.toThrow();
    expect(() => throwIfInactiveCompetitor(" Balun ")).toThrow(InactiveCompetitorError);
  });
});
