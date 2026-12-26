import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Request, Response } from "express";
import { correctSkuPackFlipController } from "../correctSkuPackFlipController.js";

vi.mock("../../../../apitasks/controllers/create-api-task/utils/createApiTaskUtil.js", () => ({
  createApiTaskUtil: vi.fn(),
}));

import { createApiTaskUtil } from "../../../../apitasks/controllers/create-api-task/utils/createApiTaskUtil.js";

function mockRes() {
  const res = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
    headersSent: false,
  };
  return res as unknown as Response & {
    status: ReturnType<typeof vi.fn>;
    json: ReturnType<typeof vi.fn>;
  };
}

const SKU_ID = "507f1f77bcf86cd799439011";

describe("correctSkuPackFlipController", () => {
  beforeEach(() => {
    vi.mocked(createApiTaskUtil).mockReset();
  });

  it("returns 401 when user missing", async () => {
    const res = mockRes();
    await correctSkuPackFlipController(
      { params: { skuId: SKU_ID }, body: { anchorDates: ["2026-12-20"] } } as unknown as Request,
      res,
    );
    expect(res.status).toHaveBeenCalledWith(401);
  });

  it("returns 400 when skuId is invalid", async () => {
    const res = mockRes();
    await correctSkuPackFlipController(
      {
        user: { id: "u1", role: "ADMIN" },
        params: { skuId: "bad" },
        body: { anchorDates: ["2026-12-20"] },
      } as unknown as Request,
      res,
    );
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("returns 400 when anchors missing", async () => {
    const res = mockRes();
    await correctSkuPackFlipController(
      {
        user: { id: "u1", role: "ADMIN" },
        params: { skuId: SKU_ID },
        body: {},
      } as unknown as Request,
      res,
    );
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("returns 202 when task accepted", async () => {
    vi.mocked(createApiTaskUtil).mockResolvedValue({
      ok: true,
      status: 202,
      data: {
        taskId: "t1",
        kind: "sku-slices.pack-flip.correct",
        status: "queued",
        phase: "queued",
        progress: 0,
        pollIntervalMs: 1000,
      },
    } as never);
    const res = mockRes();
    await correctSkuPackFlipController(
      {
        user: { id: "u1", role: "ADMIN" },
        params: { skuId: SKU_ID },
        body: { anchorDates: ["2026-12-20"] },
      } as unknown as Request,
      res,
    );
    expect(createApiTaskUtil).toHaveBeenCalledWith(
      expect.objectContaining({ kind: "sku-slices.pack-flip.correct" }),
    );
    expect(res.status).toHaveBeenCalledWith(202);
  });

  it("returns 500 when enqueue throws", async () => {
    vi.mocked(createApiTaskUtil).mockRejectedValue(new Error("boom"));
    const res = mockRes();
    await correctSkuPackFlipController(
      {
        user: { id: "u1", role: "ADMIN" },
        params: { skuId: SKU_ID },
        body: { anchorDates: ["2026-12-20"] },
      } as unknown as Request,
      res,
    );
    expect(res.status).toHaveBeenCalledWith(500);
  });

  it("forwards createApiTask errors", async () => {
    vi.mocked(createApiTaskUtil).mockResolvedValue({
      ok: false,
      status: 409,
      message: "Api task already in progress for this resource",
    });
    const res = mockRes();
    await correctSkuPackFlipController(
      {
        user: { id: "u1", role: "ADMIN" },
        params: { skuId: SKU_ID },
        body: { anchorDates: ["2026-12-20"] },
      } as unknown as Request,
      res,
    );
    expect(res.status).toHaveBeenCalledWith(409);
  });
});
