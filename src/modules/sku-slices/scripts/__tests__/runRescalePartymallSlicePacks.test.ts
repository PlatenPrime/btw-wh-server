import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import mongoose from "mongoose";

vi.mock("../../utils/rescalePartymallSlicePacksUtil.js", () => ({
  rescalePartymallSlicePacksUtil: vi.fn(),
}));

import { rescalePartymallSlicePacksUtil } from "../../utils/rescalePartymallSlicePacksUtil.js";
import {
  executeRescalePartymallSlicePacksCli,
  runRescalePartymallSlicePacksConnected,
} from "../runRescalePartymallSlicePacks.js";

describe("executeRescalePartymallSlicePacksCli", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(rescalePartymallSlicePacksUtil).mockResolvedValue({
      apply: false,
      skuCount: 1,
      fetched: 1,
      skippedNoPack: 0,
      skippedFetch: 0,
      skippedNoHistory: 3,
      patchedDays: 2,
      skippedDays: 0,
      patchedMonths: 1,
      fromDay: "2026-12-01",
      toDay: "2026-12-02",
    });
    vi.spyOn(console, "log").mockImplementation(() => undefined);
  });

  it("runs dry-run util by default", async () => {
    await executeRescalePartymallSlicePacksCli([]);
    expect(rescalePartymallSlicePacksUtil).toHaveBeenCalledWith(
      expect.objectContaining({ apply: false }),
    );
  });

  it("passes apply", async () => {
    await executeRescalePartymallSlicePacksCli(["--apply"]);
    expect(rescalePartymallSlicePacksUtil).toHaveBeenCalledWith(
      expect.objectContaining({ apply: true }),
    );
  });

  it("passes from/until and invokes onSku logger", async () => {
    vi.mocked(rescalePartymallSlicePacksUtil).mockImplementation(async (opts) => {
      opts.onSku?.({
        index: 1,
        total: 1,
        productId: "partymall-1",
        pack: 100,
        patchedDays: 1,
        skippedDays: 0,
      });
      return {
        apply: false,
        skuCount: 1,
        fetched: 1,
        skippedNoPack: 0,
        skippedFetch: 0,
        skippedNoHistory: 0,
        patchedDays: 1,
        skippedDays: 0,
        patchedMonths: 1,
        fromDay: "2026-12-01",
        toDay: "2026-12-20",
      };
    });
    await executeRescalePartymallSlicePacksCli(["--from", "2026-12-01", "--until", "2026-12-20"]);
    expect(console.log).toHaveBeenCalledWith(expect.stringContaining("skippedNoHistory=0"));
    expect(rescalePartymallSlicePacksUtil).toHaveBeenCalledWith(
      expect.objectContaining({
        apply: false,
        from: expect.any(Date),
        until: expect.any(Date),
      }),
    );
  });
});

describe("runRescalePartymallSlicePacksConnected", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("connects and disconnects even when cli args are invalid", async () => {
    const connect = vi.spyOn(mongoose, "connect").mockResolvedValue(mongoose as never);
    const disconnect = vi.spyOn(mongoose, "disconnect").mockResolvedValue(undefined);

    await expect(runRescalePartymallSlicePacksConnected(["--wat"])).rejects.toThrow(
      /Unknown argument/,
    );
    expect(connect).toHaveBeenCalledOnce();
    expect(disconnect).toHaveBeenCalledOnce();
  });
});
