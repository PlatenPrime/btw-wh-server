import { describe, expect, it } from "vitest";
import { listingArtikulsMatch } from "../listingArtikulsMatch.js";

describe("listingArtikulsMatch", () => {
  it("matches after collapsing whitespace", () => {
    expect(listingArtikulsMatch(" G90-001 ", "G90-001")).toBe(true);
    expect(listingArtikulsMatch("G90  001", "G90 001")).toBe(true);
  });

  it("rejects empty, missing, or different artikuls", () => {
    expect(listingArtikulsMatch("", "G90-001")).toBe(false);
    expect(listingArtikulsMatch("G90-001", "")).toBe(false);
    expect(listingArtikulsMatch("   ", "G90-001")).toBe(false);
    expect(listingArtikulsMatch(undefined, "G90-001")).toBe(false);
    expect(listingArtikulsMatch("G90-001", null)).toBe(false);
    expect(listingArtikulsMatch("G90-001", "G90-002")).toBe(false);
  });
});
