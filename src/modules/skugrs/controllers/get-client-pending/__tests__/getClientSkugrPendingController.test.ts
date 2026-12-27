import { beforeEach, describe, expect, it, vi } from "vitest";
import { getClientSkugrPendingController } from "../getClientSkugrPendingController.js";

vi.mock("../../get-air-client-pending/utils/getAirClientSkugrPendingUtil.js", () => ({
  getClientSkugrPendingUtil: vi.fn(),
}));

import { getClientSkugrPendingUtil } from "../../get-air-client-pending/utils/getAirClientSkugrPendingUtil.js";

describe("getClientSkugrPendingController", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("400 for unsupported konk", async () => {
    const req = { params: { konkName: "yumi" } } as never;
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

    await getClientSkugrPendingController(req, res as never);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(getClientSkugrPendingUtil).not.toHaveBeenCalled();
  });

  it("400 for inactive dojdevik", async () => {
    const req = { params: { konkName: "dojdevik" } } as never;
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

    await getClientSkugrPendingController(req, res as never);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(getClientSkugrPendingUtil).not.toHaveBeenCalled();
  });

  it("200 returns pending groups for air", async () => {
    vi.mocked(getClientSkugrPendingUtil).mockResolvedValue({
      items: [
        {
          skugrId: "g1",
          title: "Group",
          url: "https://airballoons.com.ua/g1",
          prodName: "acme",
        },
      ],
    });

    const req = { params: { konkName: "air" } } as never;
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

    await getClientSkugrPendingController(req, res as never);

    expect(getClientSkugrPendingUtil).toHaveBeenCalledWith("air");
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      message: "Client skugr pending retrieved successfully",
      data: {
        items: [
          {
            skugrId: "g1",
            title: "Group",
            url: "https://airballoons.com.ua/g1",
            prodName: "acme",
          },
        ],
      },
    });
  });
});
