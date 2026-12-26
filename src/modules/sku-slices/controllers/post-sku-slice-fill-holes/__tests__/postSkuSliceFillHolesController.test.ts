import type { Request, Response } from "express";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RoleType } from "../../../../../constants/roles.js";

vi.mock("../../../../apitasks/controllers/create-api-task/utils/createApiTaskUtil.js", () => ({
  createApiTaskUtil: vi.fn(),
}));

import { createApiTaskUtil } from "../../../../apitasks/controllers/create-api-task/utils/createApiTaskUtil.js";
import { postSkuSliceFillHolesController } from "../postSkuSliceFillHolesController.js";

describe("postSkuSliceFillHolesController", () => {
  const json = vi.fn();
  const status = vi.fn(() => ({ json }));
  const res = { status, json, headersSent: false } as unknown as Response;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(createApiTaskUtil).mockResolvedValue({
      ok: true,
      status: 202,
      data: {
        taskId: "task-1",
        kind: "sku-slices.fill-holes.run",
        params: {},
        status: "queued",
        phase: "queued",
        progress: 0,
        queuePosition: 0,
        expiresAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        pollIntervalMs: 1000,
      },
    });
  });

  it("returns 401 without user", async () => {
    await postSkuSliceFillHolesController({ body: {} } as Request, res);
    expect(status).toHaveBeenCalledWith(401);
  });

  it("returns 202 when task is accepted", async () => {
    const req = {
      user: { id: "u1", role: RoleType.ADMIN },
      body: { dateFrom: "2026-09-01", dateTo: "2026-09-03" },
    } as unknown as Request;

    await postSkuSliceFillHolesController(req, res);

    expect(createApiTaskUtil).toHaveBeenCalledWith({
      kind: "sku-slices.fill-holes.run",
      params: expect.objectContaining({
        dateFrom: new Date("2026-09-01T00:00:00.000Z"),
      }),
      userId: "u1",
      userRole: RoleType.ADMIN,
    });
    expect(status).toHaveBeenCalledWith(202);
  });

  it("returns 400 on validation error", async () => {
    const req = {
      user: { id: "u1", role: RoleType.ADMIN },
      body: { dateFrom: "2026-09-05", dateTo: "2026-09-01" },
    } as unknown as Request;

    await postSkuSliceFillHolesController(req, res);
    expect(status).toHaveBeenCalledWith(400);
    expect(createApiTaskUtil).not.toHaveBeenCalled();
  });

  it("forwards createApiTask errors", async () => {
    vi.mocked(createApiTaskUtil).mockResolvedValue({
      ok: false,
      status: 409,
      message: "Api task already in progress for this resource",
    });
    const req = {
      user: { id: "u1", role: RoleType.ADMIN },
      body: { dateFrom: "2026-09-01", dateTo: "2026-09-03" },
    } as unknown as Request;
    await postSkuSliceFillHolesController(req, res);
    expect(status).toHaveBeenCalledWith(409);
  });

  it("returns 500 when enqueue throws", async () => {
    vi.mocked(createApiTaskUtil).mockRejectedValue(new Error("boom"));
    const req = {
      user: { id: "u1", role: RoleType.ADMIN },
      body: { dateFrom: "2026-09-01", dateTo: "2026-09-03" },
    } as unknown as Request;
    await postSkuSliceFillHolesController(req, res);
    expect(status).toHaveBeenCalledWith(500);
  });
});
