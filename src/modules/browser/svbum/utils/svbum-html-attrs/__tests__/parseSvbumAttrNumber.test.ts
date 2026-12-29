import { describe, expect, it } from "vitest";
import { parseSvbumAttrNumber } from "../parseSvbumAttrNumber.js";

describe("parseSvbumAttrNumber", () => {
  it("returns null for missing or empty", () => {
    expect(parseSvbumAttrNumber(undefined)).toBeNull();
    expect(parseSvbumAttrNumber("")).toBeNull();
  });

  it("returns null for non-numeric", () => {
    expect(parseSvbumAttrNumber("abc")).toBeNull();
  });

  it("parses integers and decimals", () => {
    expect(parseSvbumAttrNumber("7")).toBe(7);
    expect(parseSvbumAttrNumber("29.2500")).toBe(29.25);
  });
});
