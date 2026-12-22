import { beforeEach, describe, expect, it, vi } from "vitest";
import { postPromUaClientFillPageController } from "../postPromUaClientFillPageController.js";

vi.mock("../utils/postPromUaClientFillPageUtil.js", () => ({
  postPromUaClientFillPageUtil: vi.fn(),
}));

import { postPromUaClientFillPageUtil } from "../utils/postPromUaClientFillPageUtil.js";

const id = "507f1f77bcf86cd799439011";
const body = {
  sourceUrl: "https://balun.com.ua/ua/g1",
  pageUrl: "https://balun.com.ua/ua/g1",
  html: "<html>ok</html>",
};

describe("postPromUaClientFillPageController", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("400 on validation error", async () => {
    const req = { params: { konkName: "balun", id: "bad" }, body: {} } as never;
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

    await postPromUaClientFillPageController(req, res as never);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(postPromUaClientFillPageUtil).not.toHaveBeenCalled();
  });

  it("404 when util reports SKUGR_NOT_FOUND", async () => {
    vi.mocked(postPromUaClientFillPageUtil).mockResolvedValue({
      ok: false,
      code: "SKUGR_NOT_FOUND",
      message: "Skugr not found",
    });
    const req = { params: { konkName: "balun", id }, body } as never;
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

    await postPromUaClientFillPageController(req, res as never);
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("422 when util reports PARSE_FAILED", async () => {
    vi.mocked(postPromUaClientFillPageUtil).mockResolvedValue({
      ok: false,
      code: "PARSE_FAILED",
      message: "Payload did not contain a Prom listing",
    });
    const req = { params: { konkName: "balun", id }, body } as never;
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

    await postPromUaClientFillPageController(req, res as never);
    expect(res.status).toHaveBeenCalledWith(422);
  });

  it("200 on success", async () => {
    vi.mocked(postPromUaClientFillPageUtil).mockResolvedValue({
      ok: true,
      stats: {
        fetched: 1,
        dedupedByUrl: 0,
        skippedAlreadyInGroup: 0,
        skippedNoProductId: 0,
        skippedProductIdConflict: 0,
        skippedNonNewskuManufacturer: 0,
        promotedFromNewsku: 0,
        linkedExisting: 0,
        updatedUrl: 0,
        created: 1,
      },
      nextPageUrl: null,
      productsOnPage: 1,
    });
    const req = { params: { konkName: "balun", id }, body } as never;
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

    await postPromUaClientFillPageController(req, res as never);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(postPromUaClientFillPageUtil).toHaveBeenCalledWith({
      konkName: "balun",
      id,
      sourceUrl: body.sourceUrl,
      pageUrl: body.pageUrl,
      html: body.html,
    });
  });
});
