import { beforeEach, describe, expect, it } from "vitest";
import { Box } from "../../models/Box.js";
import { ensureBarcodesAvailableUtil } from "../ensureBarcodesAvailableUtil.js";

describe("ensureBarcodesAvailableUtil", () => {
  beforeEach(async () => {
    await Box.deleteMany({});
    await Box.syncIndexes();
  });

  it("returns true when barcodes are free", async () => {
    await expect(ensureBarcodesAvailableUtil(["111"])).resolves.toBe(true);
  });

  it("returns false when a barcode is already used", async () => {
    await Box.create({
      artikul: "1234-5678",
      barcodes: ["111"],
      quants: [10],
    });
    await expect(ensureBarcodesAvailableUtil(["111", "222"])).resolves.toBe(false);
  });

  it("ignores the excluded box id", async () => {
    const box = await Box.create({
      artikul: "1234-5678",
      barcodes: ["111"],
      quants: [10],
    });
    await expect(ensureBarcodesAvailableUtil(["111"], box._id.toString())).resolves.toBe(true);
  });
});
