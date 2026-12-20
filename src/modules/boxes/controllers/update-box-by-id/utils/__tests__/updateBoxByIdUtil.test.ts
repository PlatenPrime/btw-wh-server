import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Art } from "../../../../../arts/models/Art.js";
import { Box } from "../../../../models/Box.js";
import { updateBoxByIdUtil } from "../updateBoxByIdUtil.js";

describe("updateBoxByIdUtil", () => {
  beforeEach(async () => {
    await Art.deleteMany({});
    await Box.deleteMany({});
    await Box.syncIndexes();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns not_found when box is missing", async () => {
    const result = await updateBoxByIdUtil({
      id: "000000000000000000000000",
      quants: [5],
    });
    expect(result).toEqual({ status: "not_found" });
  });

  it("returns current box when no fields provided", async () => {
    const box = await Box.create({
      artikul: "1234-5678",
      barcodes: ["111"],
      quants: [10],
    });
    const result = await updateBoxByIdUtil({ id: box._id.toString() });
    expect(result.status).toBe("updated");
    if (result.status === "updated") {
      expect(result.box.quants).toEqual([10]);
    }
  });

  it("returns art_not_found when new artikul has no art", async () => {
    const box = await Box.create({
      artikul: "1234-5678",
      barcodes: ["111"],
      quants: [10],
    });
    const result = await updateBoxByIdUtil({
      id: box._id.toString(),
      artikul: "9999-0001",
    });
    expect(result).toEqual({ status: "art_not_found" });
  });

  it("returns barcode_conflict when barcode belongs to another box", async () => {
    await Box.create({ artikul: "1234-5678", barcodes: ["111"], quants: [10] });
    const second = await Box.create({
      artikul: "1234-5678",
      barcodes: ["222"],
      quants: [20],
    });
    const result = await updateBoxByIdUtil({
      id: second._id.toString(),
      barcodes: ["111"],
    });
    expect(result).toEqual({ status: "barcode_conflict" });
  });

  it("updates provided fields", async () => {
    await Art.create({ artikul: "9999-0001", zone: "A1" });
    const box = await Box.create({
      artikul: "1234-5678",
      barcodes: ["111"],
      quants: [10],
    });
    const result = await updateBoxByIdUtil({
      id: box._id.toString(),
      artikul: "9999-0001",
      barcodes: ["333"],
      quants: [15],
    });
    expect(result.status).toBe("updated");
    if (result.status === "updated") {
      expect(result.box.artikul).toBe("9999-0001");
      expect(result.box.barcodes).toEqual(["333"]);
      expect(result.box.quants).toEqual([15]);
    }
  });

  it("allows keeping own barcodes", async () => {
    const box = await Box.create({
      artikul: "1234-5678",
      barcodes: ["111"],
      quants: [10],
    });
    const result = await updateBoxByIdUtil({
      id: box._id.toString(),
      barcodes: ["111", "222"],
    });
    expect(result.status).toBe("updated");
    if (result.status === "updated") {
      expect(result.box.barcodes).toEqual(["111", "222"]);
    }
  });

  it("returns not_found when update loses the document", async () => {
    const box = await Box.create({
      artikul: "1234-5678",
      barcodes: ["111"],
      quants: [10],
    });
    vi.spyOn(Box, "findByIdAndUpdate").mockResolvedValueOnce(null);
    const result = await updateBoxByIdUtil({
      id: box._id.toString(),
      quants: [11],
    });
    expect(result).toEqual({ status: "not_found" });
  });

  it("returns barcode_conflict on duplicate key race", async () => {
    const box = await Box.create({
      artikul: "1234-5678",
      barcodes: ["111"],
      quants: [10],
    });
    vi.spyOn(Box, "findByIdAndUpdate").mockRejectedValueOnce({ code: 11000 });
    const result = await updateBoxByIdUtil({
      id: box._id.toString(),
      barcodes: ["333"],
    });
    expect(result).toEqual({ status: "barcode_conflict" });
  });

  it("rethrows unexpected update errors", async () => {
    const box = await Box.create({
      artikul: "1234-5678",
      barcodes: ["111"],
      quants: [10],
    });
    vi.spyOn(Box, "findByIdAndUpdate").mockRejectedValueOnce(new Error("db down"));
    await expect(
      updateBoxByIdUtil({
        id: box._id.toString(),
        quants: [11],
      }),
    ).rejects.toThrow("db down");
  });
});
