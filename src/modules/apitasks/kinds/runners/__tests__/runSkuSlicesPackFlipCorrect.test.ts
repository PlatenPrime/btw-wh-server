import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../../events/utils/createEventUtil.js", () => ({
  createEventUtil: vi.fn(),
}));
vi.mock("../../../../sku-slices/utils/correctSkuPackFlipUtil.js", () => ({
  correctSkuPackFlipUtil: vi.fn(),
}));

import { createEventUtil } from "../../../../events/utils/createEventUtil.js";
import { correctSkuPackFlipUtil } from "../../../../sku-slices/utils/correctSkuPackFlipUtil.js";
import { ApiTaskAbortedError } from "../../apiTaskRunTypes.js";
import { InactiveCompetitorError } from "../../../../slices/utils/inactiveCompetitorError.js";
import { runSkuSlicesPackFlipCorrect } from "../runTier1ApiTaskKinds.js";

const SKU_ID = "507f1f77bcf86cd799439011";

describe("runSkuSlicesPackFlipCorrect", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fails on invalid params", async () => {
    const result = await runSkuSlicesPackFlipCorrect({ skuId: SKU_ID });
    expect(result).toEqual({ ok: false, error: "Invalid params for sku-slices.pack-flip.correct" });
  });

  it("fails when util returns sku error", async () => {
    vi.mocked(correctSkuPackFlipUtil).mockResolvedValue({
      ok: false,
      code: "SKU_NOT_FOUND",
      message: "Sku not found",
    });
    const result = await runSkuSlicesPackFlipCorrect({
      skuId: SKU_ID,
      anchorDates: ["2026-12-20"],
    });
    expect(result).toEqual({ ok: false, error: "Sku not found" });
  });

  it("runs util and writes event", async () => {
    vi.mocked(correctSkuPackFlipUtil).mockResolvedValue({
      ok: true,
      skuId: SKU_ID,
      konkName: "perfect",
      productId: "pf-1",
      confirmedAnchorDates: ["2026-12-20"],
      patches: [],
      applied: false,
    });
    const result = await runSkuSlicesPackFlipCorrect(
      { skuId: SKU_ID, anchorDates: ["2026-12-20"] },
      { userId: "u1" },
    );
    expect(result.ok).toBe(true);
    expect(createEventUtil).toHaveBeenCalled();
    if (result.ok) {
      expect(result.result).not.toHaveProperty("ok");
    }
  });

  it("skips event when userId is missing", async () => {
    vi.mocked(correctSkuPackFlipUtil).mockResolvedValue({
      ok: true,
      skuId: SKU_ID,
      konkName: "perfect",
      productId: "pf-1",
      confirmedAnchorDates: ["2026-12-20"],
      patches: [],
      applied: false,
    });
    const result = await runSkuSlicesPackFlipCorrect({
      skuId: SKU_ID,
      anchorDates: ["2026-12-20"],
    });
    expect(result.ok).toBe(true);
    expect(createEventUtil).not.toHaveBeenCalled();
  });

  it("fails when util rejects inactive competitor", async () => {
    vi.mocked(correctSkuPackFlipUtil).mockRejectedValue(new InactiveCompetitorError("dojdevik"));
    const result = await runSkuSlicesPackFlipCorrect({
      skuId: SKU_ID,
      anchorDates: ["2026-12-20"],
    });
    expect(result).toEqual({ ok: false, error: "Competitor is inactive: dojdevik" });
  });

  it("throws when aborted before util", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      runSkuSlicesPackFlipCorrect(
        { skuId: SKU_ID, anchorDates: ["2026-12-20"] },
        { signal: controller.signal },
      ),
    ).rejects.toBeInstanceOf(ApiTaskAbortedError);
  });
});
