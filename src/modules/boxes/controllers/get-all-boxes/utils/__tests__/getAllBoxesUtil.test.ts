import { beforeEach, describe, expect, it } from "vitest";
import { Box } from "../../../../models/Box.js";
import { getAllBoxesUtil } from "../getAllBoxesUtil.js";

describe("getAllBoxesUtil", () => {
  beforeEach(async () => {
    await Box.deleteMany({});
  });

  it("returns empty array when no boxes", async () => {
    await expect(getAllBoxesUtil()).resolves.toEqual([]);
  });

  it("returns all boxes sorted by artikul", async () => {
    await Box.create({ artikul: "2222-0002", barcodes: ["b2"], quants: [2] });
    await Box.create({ artikul: "1111-0001", barcodes: ["b1"], quants: [1] });
    const result = await getAllBoxesUtil();
    expect(result).toHaveLength(2);
    expect(result[0].artikul).toBe("1111-0001");
    expect(result[1].artikul).toBe("2222-0002");
  });
});
