import { beforeEach, describe, expect, it, vi } from "vitest";
import { postClientFillPageController } from "../postClientFillPageController.js";

vi.mock("../../post-air-client-fill-page/postAirClientFillPageController.js", () => ({
  postAirClientFillPageController: vi.fn(),
}));
vi.mock("../../post-promua-client-fill-page/postPromUaClientFillPageController.js", () => ({
  postPromUaClientFillPageController: vi.fn(),
}));

import { postAirClientFillPageController } from "../../post-air-client-fill-page/postAirClientFillPageController.js";
import { postPromUaClientFillPageController } from "../../post-promua-client-fill-page/postPromUaClientFillPageController.js";

describe("postClientFillPageController", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("dispatches air to air fill controller", async () => {
    const req = { params: { konkName: "air" } } as never;
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    await postClientFillPageController(req, res as never);
    expect(postAirClientFillPageController).toHaveBeenCalledWith(req, res);
    expect(postPromUaClientFillPageController).not.toHaveBeenCalled();
  });

  it("dispatches balun to Prom fill controller", async () => {
    const req = { params: { konkName: "Balun" } } as never;
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    await postClientFillPageController(req, res as never);
    expect(postPromUaClientFillPageController).toHaveBeenCalledWith(req, res);
  });

  it("400 for unsupported konk", async () => {
    const req = { params: { konkName: "yumi" } } as never;
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    await postClientFillPageController(req, res as never);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(postAirClientFillPageController).not.toHaveBeenCalled();
    expect(postPromUaClientFillPageController).not.toHaveBeenCalled();
  });
});
