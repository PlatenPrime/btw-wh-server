import { describe, expect, it } from "vitest";
import {
  getInactiveCompetitorNames,
  inactiveCompetitors,
  isInactiveCompetitor,
} from "../inactiveCompetitors.js";

describe("isInactiveCompetitor", () => {
  it("accepts frozen konks regardless of casing", () => {
    expect(isInactiveCompetitor("balun")).toBe(true);
    expect(isInactiveCompetitor(" Dojdevik ")).toBe(true);
    expect([...inactiveCompetitors]).toEqual(["balun", "dojdevik"]);
  });

  it("rejects active and excluded-but-live konks", () => {
    expect(isInactiveCompetitor("air")).toBe(false);
    expect(isInactiveCompetitor("yumi")).toBe(false);
    expect(isInactiveCompetitor("")).toBe(false);
  });

  it("returns normalized inactive names", () => {
    expect(getInactiveCompetitorNames()).toEqual(["balun", "dojdevik"]);
  });
});
