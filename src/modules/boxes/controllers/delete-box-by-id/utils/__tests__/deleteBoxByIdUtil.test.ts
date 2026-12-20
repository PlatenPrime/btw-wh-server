import { beforeEach, describe, expect, it } from "vitest";
import { Box } from "../../../../models/Box.js";
import { deleteBoxByIdUtil } from "../deleteBoxByIdUtil.js";

describe("deleteBoxByIdUtil", () => {
  beforeEach(async () => {
    await Box.deleteMany({});
  });

  it("returns null when box not found", async () => {
    const result = await deleteBoxByIdUtil("000000000000000000000000");
    expect(result).toBeNull();
  });

  it("deletes box and returns deleted document", async () => {
    const box = await Box.create({
      artikul: "1234-5678",
      barcodes: ["111"],
      quants: [10],
    });
    const result = await deleteBoxByIdUtil(box._id.toString());
    expect(result?.artikul).toBe("1234-5678");
    expect(await Box.findById(box._id)).toBeNull();
  });
});
