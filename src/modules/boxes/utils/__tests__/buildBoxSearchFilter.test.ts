import { describe, expect, it } from "vitest";
import { buildBoxSearchFilter } from "../buildBoxSearchFilter.js";

describe("buildBoxSearchFilter", () => {
  it("returns empty filter when search is missing", () => {
    expect(buildBoxSearchFilter()).toEqual({});
  });

  it("returns empty filter when search is blank", () => {
    expect(buildBoxSearchFilter("   ")).toEqual({});
  });

  it("builds escaped case-insensitive filter for artikul and barcodes", () => {
    expect(buildBoxSearchFilter("12.3")).toEqual({
      $or: [
        { artikul: { $regex: "12\\.3", $options: "i" } },
        { barcodes: { $regex: "12\\.3", $options: "i" } },
      ],
    });
  });
});
