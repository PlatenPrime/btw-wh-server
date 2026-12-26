import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import mongoose from "mongoose";

vi.mock("../../utils/fillSkuSliceMonthsHolesUtil.js", () => ({
  fillSkuSliceMonthsHolesUtil: vi.fn(),
}));

import { fillSkuSliceMonthsHolesUtil } from "../../utils/fillSkuSliceMonthsHolesUtil.js";
import {
  executeFillSkuSliceMonthHolesCli,
  runFillSkuSliceMonthHolesConnected,
} from "../runFillSkuSliceMonthHoles.js";

describe("executeFillSkuSliceMonthHolesCli", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(fillSkuSliceMonthsHolesUtil).mockResolvedValue({
      apply: false,
      konkCount: 1,
      scannedProducts: 2,
      fixedDays: 3,
      fixedMonths: 1,
    });
    vi.spyOn(console, "log").mockImplementation(() => undefined);
  });

  it("runs dry-run util and logs batch progress", async () => {
    vi.mocked(fillSkuSliceMonthsHolesUtil).mockImplementation(async (input) => {
      input.onBatch?.({
        konkName: "air",
        batchIndex: 1,
        batchTotal: 1,
        productCount: 2,
        batchFixedDays: 3,
        batchFixedMonths: 1,
        totalFixedDays: 3,
        totalFixedMonths: 1,
      });
      return {
        apply: false,
        konkCount: 1,
        scannedProducts: 2,
        fixedDays: 3,
        fixedMonths: 1,
      };
    });

    const result = await executeFillSkuSliceMonthHolesCli(["--konk", "air"]);
    expect(result.fixedDays).toBe(3);
    expect(fillSkuSliceMonthsHolesUtil).toHaveBeenCalledWith(
      expect.objectContaining({ apply: false, konkName: "air" }),
    );
    expect(console.log).toHaveBeenCalledWith(expect.stringContaining("batch 1/1"));
  });

  it("forwards from/to/apply to the util", async () => {
    await executeFillSkuSliceMonthHolesCli([
      "--from",
      "2026-09-01",
      "--to",
      "2026-09-30",
      "--apply",
    ]);
    expect(fillSkuSliceMonthsHolesUtil).toHaveBeenCalledWith(
      expect.objectContaining({
        apply: true,
        dateFrom: new Date("2026-09-01T00:00:00.000Z"),
        dateTo: new Date("2026-09-30T00:00:00.000Z"),
      }),
    );
  });
});

describe("runFillSkuSliceMonthHolesConnected", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("connects and disconnects even when cli args are invalid", async () => {
    const connect = vi.spyOn(mongoose, "connect").mockResolvedValue(mongoose as never);
    const disconnect = vi.spyOn(mongoose, "disconnect").mockResolvedValue(undefined);

    await expect(runFillSkuSliceMonthHolesConnected(["--wat"])).rejects.toThrow(/Unknown argument/);
    expect(connect).toHaveBeenCalledOnce();
    expect(disconnect).toHaveBeenCalledOnce();
  });
});
