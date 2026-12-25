import { beforeEach, describe, expect, it, vi } from "vitest";
import { getClientPendingController } from "../getClientPendingController.js";

vi.mock("../../get-air-client-pending/utils/getAirClientPendingUtil.js", () => ({
  getClientPendingUtil: vi.fn(),
  ClientSliceDateNotAllowedError: class ClientSliceDateNotAllowedError extends Error {},
}));

import { getClientPendingUtil } from "../../get-air-client-pending/utils/getAirClientPendingUtil.js";

describe("getClientPendingController", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("400 for unsupported konk", async () => {
    const req = { params: { konkName: "yumi" }, query: {} } as never;
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

    await getClientPendingController(req, res as never);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(getClientPendingUtil).not.toHaveBeenCalled();
  });

  it("200 returns pending payload for balun", async () => {
    const date = new Date("2026-07-26T00:00:00.000Z");
    vi.mocked(getClientPendingUtil).mockResolvedValue({
      date,
      items: [
        {
          skuId: "s1",
          productId: "balun-1",
          title: "One",
          url: "https://balun.com.ua/ua/p1-x.html",
        },
      ],
      rotation: null,
    });

    const req = { params: { konkName: "balun" }, query: {} } as never;
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

    await getClientPendingController(req, res as never);

    expect(getClientPendingUtil).toHaveBeenCalledWith("balun", expect.any(Date), undefined);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      message: "Client pending retrieved successfully",
      data: {
        date,
        items: [
          {
            skuId: "s1",
            productId: "balun-1",
            title: "One",
            url: "https://balun.com.ua/ua/p1-x.html",
          },
        ],
        rotation: null,
      },
    });
  });

  it("400 on invalid date query", async () => {
    const req = { params: { konkName: "balun" }, query: { date: "26-07-2026" } } as never;
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

    await getClientPendingController(req, res as never);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(getClientPendingUtil).not.toHaveBeenCalled();
  });

  it("passes parsed date to util", async () => {
    vi.mocked(getClientPendingUtil).mockResolvedValue({
      date: new Date("2026-07-26T00:00:00.000Z"),
      items: [],
      rotation: null,
    });
    const req = { params: { konkName: "balun" }, query: { date: "2026-07-26" } } as never;
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

    await getClientPendingController(req, res as never);

    expect(getClientPendingUtil).toHaveBeenCalledWith(
      "balun",
      expect.any(Date),
      new Date("2026-07-26T00:00:00.000Z"),
    );
  });
});
