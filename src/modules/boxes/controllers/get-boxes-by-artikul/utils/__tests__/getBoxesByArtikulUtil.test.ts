import { beforeEach, describe, expect, it } from "vitest";
import { Box } from "../../../../models/Box.js";
import { getBoxesByArtikulUtil } from "../getBoxesByArtikulUtil.js";

describe("getBoxesByArtikulUtil", () => {
  beforeEach(async () => {
    await Box.deleteMany({});
  });

  it("returns empty array when artikul has no boxes", async () => {
    const result = await getBoxesByArtikulUtil("1234-5678");
    expect(result).toEqual([]);
  });

  it("returns only boxes of the given artikul", async () => {
    await Box.create({ artikul: "1234-5678", barcodes: ["111"], quants: [10] });
    await Box.create({ artikul: "1234-5678", barcodes: ["222"], quants: [20] });
    await Box.create({ artikul: "9999-0001", barcodes: ["333"], quants: [30] });
    const result = await getBoxesByArtikulUtil("1234-5678");
    expect(result).toHaveLength(2);
    expect(result.every((box) => box.artikul === "1234-5678")).toBe(true);
  });

  it("sorts boxes of the same artikul by _id", async () => {
    const first = await Box.create({ artikul: "1234-5678", barcodes: ["111"], quants: [10] });
    const second = await Box.create({ artikul: "1234-5678", barcodes: ["222"], quants: [20] });
    const result = await getBoxesByArtikulUtil("1234-5678");
    const expectedIds = [first._id.toString(), second._id.toString()].sort();
    expect(result.map((box) => box._id.toString())).toEqual(expectedIds);
  });
});
