import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Art } from "../../../../../arts/models/Art.js";
import { Box } from "../../../../models/Box.js";
import { createBoxUtil } from "../createBoxUtil.js";

describe("createBoxUtil", () => {
  beforeEach(async () => {
    await Art.deleteMany({});
    await Box.deleteMany({});
    await Box.syncIndexes();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("creates box when art exists", async () => {
    await Art.create({ artikul: "1234-5678", zone: "A1" });
    const result = await createBoxUtil({
      artikul: "1234-5678",
      barcodes: ["111"],
      quants: [10, 20],
    });
    expect(result.status).toBe("created");
    if (result.status === "created") {
      expect(result.box.artikul).toBe("1234-5678");
      expect(result.box.barcodes).toEqual(["111"]);
      expect(result.box.quants).toEqual([10, 20]);
    }
  });

  it("returns art_not_found when art is missing", async () => {
    const result = await createBoxUtil({
      artikul: "1234-5678",
      barcodes: ["111"],
      quants: [10],
    });
    expect(result).toEqual({ status: "art_not_found" });
  });

  it("returns barcode_conflict when barcode is already used", async () => {
    await Art.create({ artikul: "1234-5678", zone: "A1" });
    await Box.create({ artikul: "1234-5678", barcodes: ["111"], quants: [10] });
    const result = await createBoxUtil({
      artikul: "1234-5678",
      barcodes: ["111"],
      quants: [20],
    });
    expect(result).toEqual({ status: "barcode_conflict" });
  });

  it("returns barcode_conflict on duplicate key race", async () => {
    await Art.create({ artikul: "1234-5678", zone: "A1" });
    vi.spyOn(Box, "create").mockRejectedValueOnce({ code: 11000 });
    const result = await createBoxUtil({
      artikul: "1234-5678",
      barcodes: ["111"],
      quants: [10],
    });
    expect(result).toEqual({ status: "barcode_conflict" });
  });

  it("rethrows unexpected create errors", async () => {
    await Art.create({ artikul: "1234-5678", zone: "A1" });
    vi.spyOn(Box, "create").mockRejectedValueOnce(new Error("db down"));
    await expect(
      createBoxUtil({
        artikul: "1234-5678",
        barcodes: ["111"],
        quants: [10],
      }),
    ).rejects.toThrow("db down");
  });
});
