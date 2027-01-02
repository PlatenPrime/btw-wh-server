import { describe, expect, it } from "vitest";
import { sortSkugrSkuSalesRows } from "../sortSkugrSkuSalesRows.js";

const rows = [
  { id: "a", title: "Charlie", productId: "a", salesPcs: 1, salesUah: 30 },
  { id: "b", title: "Alpha", productId: "b", salesPcs: 5, salesUah: 10 },
  { id: "c", title: "Bravo", productId: "c", salesPcs: 5, salesUah: 40 },
];

describe("sortSkugrSkuSalesRows", () => {
  it("keeps the original order when sortBy is omitted", () => {
    const sorted = sortSkugrSkuSalesRows(rows, undefined, "asc");
    expect(sorted.map((row) => row.id)).toEqual(["a", "b", "c"]);
    expect(rows.map((row) => row.id)).toEqual(["a", "b", "c"]);
  });

  it("sorts by salesPcs desc and breaks sales ties by productId", () => {
    const sorted = sortSkugrSkuSalesRows(rows, "sales");
    expect(sorted.map((row) => row.id)).toEqual(["b", "c", "a"]);
  });

  it("sorts by salesPcs asc", () => {
    const sorted = sortSkugrSkuSalesRows(rows, "sales", "asc");
    expect(sorted.map((row) => row.id)).toEqual(["a", "b", "c"]);
  });

  it("sorts by salesUah desc", () => {
    const sorted = sortSkugrSkuSalesRows(rows, "revenue");
    expect(sorted.map((row) => row.id)).toEqual(["c", "a", "b"]);
  });

  it("sorts by title asc", () => {
    const sorted = sortSkugrSkuSalesRows(rows, "title", "asc");
    expect(sorted.map((row) => row.id)).toEqual(["b", "c", "a"]);
  });

  it("sorts by title desc by default", () => {
    const sorted = sortSkugrSkuSalesRows(rows, "title");
    expect(sorted.map((row) => row.id)).toEqual(["a", "c", "b"]);
  });
});
