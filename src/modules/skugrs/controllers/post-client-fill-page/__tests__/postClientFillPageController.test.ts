import { beforeEach, describe, expect, it, vi } from "vitest";
import { postClientFillPageController } from "../postClientFillPageController.js";

vi.mock("../../post-air-client-fill-page/postAirClientFillPageController.js", () => ({
  postAirClientFillPageController: vi.fn(),
}));

import { postAirClientFillPageController } from "../../post-air-client-fill-page/postAirClientFillPageController.js";

describe("postClientFillPageController", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("dispatches air to air fill controller", async () => {
    const req = { params: { konkName: "air" } } as never;
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    await postClientFillPageController(req, res as never);
    expect(postAirClientFillPageController).toHaveBeenCalledWith(req, res);
  });

  it("400 for inactive balun", async () => {
    const req = { params: { konkName: "Balun" } } as never;
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    await postClientFillPageController(req, res as never);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(postAirClientFillPageController).not.toHaveBeenCalled();
  });

  it("400 for unsupported konk", async () => {
    const req = { params: { konkName: "yumi" } } as never;
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    await postClientFillPageController(req, res as never);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(postAirClientFillPageController).not.toHaveBeenCalled();
  });
});
