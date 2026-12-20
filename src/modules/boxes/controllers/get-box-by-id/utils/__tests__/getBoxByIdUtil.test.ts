import { beforeEach, describe, expect, it } from "vitest";
import { Box } from "../../../../models/Box.js";
import { getBoxByIdUtil } from "../getBoxByIdUtil.js";

describe("getBoxByIdUtil", () => {
  beforeEach(async () => {
    await Box.deleteMany({});
  });

  it("returns null when box not found", async () => {
    const result = await getBoxByIdUtil("000000000000000000000000");
    expect(result).toBeNull();
  });

  it("returns box when found", async () => {
    const box = await Box.create({
      artikul: "1234-5678",
      barcodes: ["111"],
      quants: [10],
    });
    const result = await getBoxByIdUtil(box._id.toString());
    expect(result?.artikul).toBe("1234-5678");
  });
});
