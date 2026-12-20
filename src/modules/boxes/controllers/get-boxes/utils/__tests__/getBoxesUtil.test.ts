import { beforeEach, describe, expect, it } from "vitest";
import { Box } from "../../../../models/Box.js";
import { getBoxesUtil } from "../getBoxesUtil.js";

describe("getBoxesUtil", () => {
  beforeEach(async () => {
    await Box.deleteMany({});
  });

  it("returns boxes sorted by artikul", async () => {
    await Box.create({ artikul: "2222-0002", barcodes: ["b2"], quants: [2] });
    await Box.create({ artikul: "1111-0001", barcodes: ["b1"], quants: [1] });
    const result = await getBoxesUtil({ page: 1, limit: 10, search: "" });
    expect(result.boxes.map((box) => box.artikul)).toEqual(["1111-0001", "2222-0002"]);
    expect(result.pagination.total).toBe(2);
  });

  it("paginates results", async () => {
    await Box.create({ artikul: "1111-0001", barcodes: ["b1"], quants: [1] });
    await Box.create({ artikul: "2222-0002", barcodes: ["b2"], quants: [2] });
    await Box.create({ artikul: "3333-0003", barcodes: ["b3"], quants: [3] });
    const result = await getBoxesUtil({ page: 2, limit: 1, search: "" });
    expect(result.boxes).toHaveLength(1);
    expect(result.boxes[0].artikul).toBe("2222-0002");
    expect(result.pagination.totalPages).toBe(3);
  });

  it("searches by artikul", async () => {
    await Box.create({ artikul: "1234-5678", barcodes: ["aaa"], quants: [1] });
    await Box.create({ artikul: "9999-0001", barcodes: ["bbb"], quants: [2] });
    const result = await getBoxesUtil({ page: 1, limit: 10, search: "1234" });
    expect(result.boxes).toHaveLength(1);
    expect(result.boxes[0].artikul).toBe("1234-5678");
  });

  it("searches by barcode", async () => {
    await Box.create({ artikul: "1234-5678", barcodes: ["scan-111"], quants: [1] });
    await Box.create({ artikul: "9999-0001", barcodes: ["other"], quants: [2] });
    const result = await getBoxesUtil({ page: 1, limit: 10, search: "SCAN" });
    expect(result.boxes).toHaveLength(1);
    expect(result.boxes[0].barcodes).toEqual(["scan-111"]);
  });
});
