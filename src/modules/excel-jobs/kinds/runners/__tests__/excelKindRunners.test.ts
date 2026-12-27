import { describe, expect, it } from "vitest";
import { runArtsExport, runGraboSkus, runSkugrsExport } from "../runWarehouseExcelKinds.js";

describe("excel kind runners", () => {
  it("grabo builds a buffer", async () => {
    const result = await runGraboSkus({});
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(Buffer.isBuffer(result.buffer)).toBe(true);
      expect(result.fileName).toMatch(/\.xlsx$/);
    }
  });

  it("skugrs export builds a buffer", async () => {
    const result = await runSkugrsExport({});
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(Buffer.isBuffer(result.buffer)).toBe(true);
      expect(result.fileName).toMatch(/^skugrs-\d{4}-\d{2}-\d{2}\.xlsx$/);
    }
  });

  it("skugrs export rejects invalid params", async () => {
    const result = await runSkugrsExport("nope");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe("Validation error");
    }
  });

  it("arts export fails when catalog is empty", async () => {
    const result = await runArtsExport({});
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe("No arts found to export");
    }
  });
});
