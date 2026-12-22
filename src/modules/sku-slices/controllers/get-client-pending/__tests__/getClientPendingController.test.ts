import { beforeEach, describe, expect, it, vi } from "vitest";
import { getClientPendingController } from "../getClientPendingController.js";

vi.mock("../../get-air-client-pending/utils/getAirClientPendingUtil.js", () => ({
  getClientPendingUtil: vi.fn(),
}));

import { getClientPendingUtil } from "../../get-air-client-pending/utils/getAirClientPendingUtil.js";

describe("getClientPendingController", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("400 for unsupported konk", async () => {
    const req = { params: { konkName: "yumi" } } as never;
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

    const req = { params: { konkName: "balun" } } as never;
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

    await getClientPendingController(req, res as never);

    expect(getClientPendingUtil).toHaveBeenCalledWith("balun");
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
});
