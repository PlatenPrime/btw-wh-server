import { beforeEach, describe, expect, it } from "vitest";
import { Box } from "../../../../models/Box.js";
import { getBoxByBarcodeUtil } from "../getBoxByBarcodeUtil.js";

describe("getBoxByBarcodeUtil", () => {
  beforeEach(async () => {
    await Box.deleteMany({});
  });

  it("returns null when barcode is unknown", async () => {
    const result = await getBoxByBarcodeUtil("missing");
    expect(result).toBeNull();
  });

  it("returns box by exact barcode", async () => {
    await Box.create({
      artikul: "1234-5678",
      barcodes: ["111", "222"],
      quants: [10],
    });
    const result = await getBoxByBarcodeUtil("222");
    expect(result?.artikul).toBe("1234-5678");
  });
});
