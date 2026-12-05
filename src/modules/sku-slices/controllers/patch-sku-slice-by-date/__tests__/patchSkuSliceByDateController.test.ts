import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Request, Response } from "express";
import { patchSkuSliceByDateController } from "../patchSkuSliceByDateController.js";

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

describe("patchSkuSliceByDateController", () => {
  beforeEach(() => {
    vi.mocked(createApiTaskUtil).mockReset();
  });

  it("returns 401 when user missing", async () => {
    const req = {
      params: { skuId: "507f1f77bcf86cd799439011" },
      body: { date: "2026-09-20", stock: 3, price: 110 },
    } as unknown as Request;
    const res = mockRes();

    await patchSkuSliceByDateController(req, res);

    expect(createApiTaskUtil).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(401);
  });

  it("returns 400 when skuId invalid", async () => {
    const req = {
      user: { id: "u1", role: "ADMIN" },
      params: { skuId: "bad" },
      body: { date: "2026-09-20", stock: 3, price: 110 },
    } as unknown as Request;
    const res = mockRes();

    await patchSkuSliceByDateController(req, res);

    expect(createApiTaskUtil).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("returns 400 when stock is not a number", async () => {
    const req = {
      user: { id: "u1", role: "ADMIN" },
      params: { skuId: "507f1f77bcf86cd799439011" },
      body: { date: "2026-09-20", stock: "3", price: 110 },
    } as unknown as Request;
    const res = mockRes();

    await patchSkuSliceByDateController(req, res);

    expect(createApiTaskUtil).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("returns 400 when date mixed with dateFrom", async () => {
    const req = {
      user: { id: "u1", role: "ADMIN" },
      params: { skuId: "507f1f77bcf86cd799439011" },
      body: {
        date: "2026-09-20",
        dateFrom: "2026-09-20",
        dateTo: "2026-09-21",
        stock: 3,
        price: 110,
      },
    } as unknown as Request;
    const res = mockRes();

    await patchSkuSliceByDateController(req, res);

    expect(createApiTaskUtil).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("returns 400 when date mixed with periods", async () => {
    const req = {
      user: { id: "u1", role: "ADMIN" },
      params: { skuId: "507f1f77bcf86cd799439011" },
      body: {
        date: "2026-09-20",
        periods: [{ dateFrom: "2026-09-20", dateTo: "2026-09-21" }],
        stock: 3,
        price: 110,
      },
    } as unknown as Request;
    const res = mockRes();

    await patchSkuSliceByDateController(req, res);

    expect(createApiTaskUtil).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("enqueues api task for single day and returns 202", async () => {
    vi.mocked(createApiTaskUtil).mockResolvedValue({
      ok: true,
      status: 202,
      data: {
        taskId: "t1",
        kind: "sku-slices.patch-by-date",
        status: "queued",
        phase: "queued",
        progress: 0,
        queuePosition: 1,
        expiresAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        pollIntervalMs: 1000,
      },
    } as never);

    const req = {
      user: { id: "u1", role: "ADMIN" },
      params: { skuId: "507f1f77bcf86cd799439011" },
      body: { date: "2026-09-20", stock: 3, price: 110 },
    } as unknown as Request;
    const res = mockRes();

    await patchSkuSliceByDateController(req, res);

    expect(createApiTaskUtil).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: "sku-slices.patch-by-date",
        userId: "u1",
        userRole: "ADMIN",
        params: expect.objectContaining({
          skuId: "507f1f77bcf86cd799439011",
          stock: 3,
          price: 110,
        }),
      }),
    );
    expect(res.status).toHaveBeenCalledWith(202);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        message: "Api task accepted",
        data: expect.objectContaining({ taskId: "t1", kind: "sku-slices.patch-by-date" }),
      }),
    );
  });

  it("enqueues api task for range and returns 202", async () => {
    vi.mocked(createApiTaskUtil).mockResolvedValue({
      ok: true,
      status: 202,
      data: {
        taskId: "t2",
        kind: "sku-slices.patch-by-date",
        status: "queued",
        phase: "queued",
        progress: 0,
        pollIntervalMs: 1000,
      },
    } as never);

    const req = {
      user: { id: "u1", role: "ADMIN" },
      params: { skuId: "507f1f77bcf86cd799439011" },
      body: {
        dateFrom: "2026-09-20",
        dateTo: "2026-09-21",
        stock: 3,
        price: 110,
      },
    } as unknown as Request;
    const res = mockRes();

    await patchSkuSliceByDateController(req, res);

    expect(createApiTaskUtil).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: "sku-slices.patch-by-date",
        params: expect.objectContaining({
          dateFrom: expect.any(Date),
          dateTo: expect.any(Date),
        }),
      }),
    );
    expect(res.status).toHaveBeenCalledWith(202);
  });

  it("enqueues api task for periods and returns 202", async () => {
    vi.mocked(createApiTaskUtil).mockResolvedValue({
      ok: true,
      status: 202,
      data: {
        taskId: "t3",
        kind: "sku-slices.patch-by-date",
        status: "queued",
        phase: "queued",
        progress: 0,
        pollIntervalMs: 1000,
      },
    } as never);

    const req = {
      user: { id: "u1", role: "ADMIN" },
      params: { skuId: "507f1f77bcf86cd799439011" },
      body: {
        periods: [
          { dateFrom: "2026-09-20", dateTo: "2026-09-21" },
          { dateFrom: "2026-09-25", dateTo: "2026-09-25" },
        ],
        stock: 3,
        price: 110,
      },
    } as unknown as Request;
    const res = mockRes();

    await patchSkuSliceByDateController(req, res);

    expect(createApiTaskUtil).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: "sku-slices.patch-by-date",
        params: expect.objectContaining({
          periods: expect.any(Array),
        }),
      }),
    );
    expect(res.status).toHaveBeenCalledWith(202);
  });

  it("forwards createApiTaskUtil failure status", async () => {
    vi.mocked(createApiTaskUtil).mockResolvedValue({
      ok: false,
      status: 409,
      message: "Api task already in progress for this resource",
    });

    const req = {
      user: { id: "u1", role: "ADMIN" },
      params: { skuId: "507f1f77bcf86cd799439011" },
      body: { date: "2026-09-20", stock: 3, price: 110 },
    } as unknown as Request;
    const res = mockRes();

    await patchSkuSliceByDateController(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({
      message: "Api task already in progress for this resource",
    });
  });
});
