import { describe, expect, it } from "vitest";
import { escapeRegex } from "../escapeRegex.js";

describe("escapeRegex", () => {
  it("escapes regex special characters", () => {
    expect(escapeRegex("12.3*4")).toBe("12\\.3\\*4");
  });

  it("returns plain text unchanged", () => {
    expect(escapeRegex("1234-5678")).toBe("1234-5678");
  });
});
