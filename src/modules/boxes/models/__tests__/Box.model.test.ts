import { beforeEach, describe, expect, it } from "vitest";
import { Box } from "../Box.js";

const validBox = {
  artikul: "1234-5678",
  barcodes: ["4600000000001"],
  quants: [10],
};

describe("Box Model", () => {
  beforeEach(async () => {
    await Box.deleteMany({});
    await Box.syncIndexes();
  });

  describe("Schema Validation", () => {
    it("should fail without required artikul field", async () => {
      const box = new Box({ barcodes: validBox.barcodes, quants: validBox.quants });
      await expect(box.save()).rejects.toThrow();
    });

    it("should fail without required barcodes field", async () => {
      const box = new Box({ artikul: validBox.artikul, quants: validBox.quants });
      await expect(box.save()).rejects.toThrow();
    });

    it("should fail without required quants field", async () => {
      const box = new Box({ artikul: validBox.artikul, barcodes: validBox.barcodes });
      await expect(box.save()).rejects.toThrow();
    });

    it("should fail when artikul format is invalid", async () => {
      const box = new Box({ ...validBox, artikul: "ART-001" });
      await expect(box.save()).rejects.toThrow();
    });

    it("should fail when barcodes is empty", async () => {
      const box = new Box({ ...validBox, barcodes: [] });
      await expect(box.save()).rejects.toThrow();
    });

    it("should fail when a barcode is blank", async () => {
      const box = new Box({ ...validBox, barcodes: ["  "] });
      await expect(box.save()).rejects.toThrow();
    });

    it("should fail when barcodes are duplicated in the same box", async () => {
      const box = new Box({ ...validBox, barcodes: ["111", "111"] });
      await expect(box.save()).rejects.toThrow();
    });

    it("should fail when quants is empty", async () => {
      const box = new Box({ ...validBox, quants: [] });
      await expect(box.save()).rejects.toThrow();
    });

    it("should fail when a quant is not positive", async () => {
      const box = new Box({ ...validBox, quants: [0] });
      await expect(box.save()).rejects.toThrow();
    });

    it("should fail when quants are duplicated in the same box", async () => {
      const box = new Box({ ...validBox, quants: [5, 5] });
      await expect(box.save()).rejects.toThrow();
    });

    it("should save with required fields and timestamps", async () => {
      const saved = await new Box(validBox).save();
      expect(saved.artikul).toBe("1234-5678");
      expect(saved.barcodes).toEqual(["4600000000001"]);
      expect(saved.quants).toEqual([10]);
      expect(saved.createdAt).toBeInstanceOf(Date);
      expect(saved.updatedAt).toBeInstanceOf(Date);
    });

    it("should allow several boxes for the same artikul", async () => {
      await Box.create(validBox);
      const second = await Box.create({
        artikul: "1234-5678",
        barcodes: ["4600000000002"],
        quants: [20, 40],
      });
      expect(second.artikul).toBe("1234-5678");
      expect(await Box.countDocuments({ artikul: "1234-5678" })).toBe(2);
    });

    it("should enforce unique barcode across boxes", async () => {
      await Box.create(validBox);
      await expect(
        Box.create({
          artikul: "8765-4321",
          barcodes: ["4600000000001"],
          quants: [12],
        }),
      ).rejects.toThrow();
    });
  });
});
