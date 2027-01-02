import { describe, expect, it } from "vitest";
import {
  resolveSkuExcelSortOrder,
  sortSkuExcelRowsByScore,
  sortSkuExcelRowsByTitle,
} from "../sortSkuExcelRows.js";

const row = (productId: string, title = productId) => ({ productId, title });

describe("resolveSkuExcelSortOrder", () => {
  it("defaults to desc and keeps asc", () => {
    expect(resolveSkuExcelSortOrder()).toBe("desc");
    expect(resolveSkuExcelSortOrder("desc")).toBe("desc");
    expect(resolveSkuExcelSortOrder("asc")).toBe("asc");
  });
});

describe("sortSkuExcelRowsByScore", () => {
  it("sorts desc by default and breaks ties by productId", () => {
    const sorted = sortSkuExcelRowsByScore([row("aaa"), row("zzz"), row("mmm")], (item) =>
      item.productId === "mmm" ? 1 : 10,
    );
    expect(sorted.map((item) => item.productId)).toEqual(["aaa", "zzz", "mmm"]);
  });

  it("sorts asc when requested", () => {
    const sorted = sortSkuExcelRowsByScore(
      [row("aaa"), row("zzz"), row("mmm")],
      (item) => (item.productId === "mmm" ? 1 : 10),
      "asc",
    );
    expect(sorted.map((item) => item.productId)).toEqual(["mmm", "aaa", "zzz"]);
  });
});

describe("sortSkuExcelRowsByTitle", () => {
  it("sorts titles desc and breaks ties by productId", () => {
    const sorted = sortSkuExcelRowsByTitle(
      [row("b", "Beta"), row("a", "Alpha"), row("c", "Alpha")],
      "desc",
    );
    expect(sorted.map((item) => item.productId)).toEqual(["b", "a", "c"]);
  });

  it("sorts titles asc", () => {
    const sorted = sortSkuExcelRowsByTitle(
      [row("b", "Beta"), row("a", "Alpha"), row("c", "Alpha")],
      "asc",
    );
    expect(sorted.map((item) => item.productId)).toEqual(["a", "c", "b"]);
  });

  it("defaults title sort to desc", () => {
    const sorted = sortSkuExcelRowsByTitle([row("a", "Alpha"), row("b", "Beta")]);
    expect(sorted.map((item) => item.productId)).toEqual(["b", "a"]);
  });
});
