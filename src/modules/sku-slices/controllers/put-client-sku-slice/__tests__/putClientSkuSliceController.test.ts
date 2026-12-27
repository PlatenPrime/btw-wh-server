import { beforeEach, describe, expect, it, vi } from "vitest";
import { putClientSkuSliceController } from "../putClientSkuSliceController.js";

vi.mock("../../put-air-client-sku-slice/utils/putAirClientSkuSliceUtil.js", () => ({
  putClientSkuSliceUtil: vi.fn(),
}));

import { putClientSkuSliceUtil } from "../../put-air-client-sku-slice/utils/putAirClientSkuSliceUtil.js";

describe("putClientSkuSliceController", () => {
  const skuId = "507f1f77bcf86cd799439011";
  const body = {
    sourceUrl: "https://air.com.ua/ua/p1-x.html",
    html: "<html>ok</html>",
    cart: { quantity: 4, graphqlPrice: 1.2 },
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("400 on validation error", async () => {
    const req = { params: { konkName: "yumi", skuId }, body } as never;
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

    await putClientSkuSliceController(req, res as never);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(putClientSkuSliceUtil).not.toHaveBeenCalled();
  });

  it("404 when util reports SKU_NOT_FOUND", async () => {
    vi.mocked(putClientSkuSliceUtil).mockResolvedValue({
      ok: false,
      code: "SKU_NOT_FOUND",
      message: "Sku not found",
    });
    const req = { params: { konkName: "air", skuId }, body } as never;
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

    await putClientSkuSliceController(req, res as never);
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("422 when util reports CART_REQUIRED", async () => {
    vi.mocked(putClientSkuSliceUtil).mockResolvedValue({
      ok: false,
      code: "CART_REQUIRED",
      message: "In-stock Prom page requires cart outcome",
    });
    const req = { params: { konkName: "air", skuId }, body } as never;
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

    await putClientSkuSliceController(req, res as never);
    expect(res.status).toHaveBeenCalledWith(422);
    expect(res.json).toHaveBeenCalledWith({
      message: "In-stock Prom page requires cart outcome",
      code: "CART_REQUIRED",
    });
  });

  it("400 when util reports KONK_MISMATCH", async () => {
    vi.mocked(putClientSkuSliceUtil).mockResolvedValue({
      ok: false,
      code: "KONK_MISMATCH",
      message: "Sku competitor does not match client ingest konk",
    });
    const req = { params: { konkName: "air", skuId }, body } as never;
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

    await putClientSkuSliceController(req, res as never);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("200 on saved", async () => {
    const date = new Date("2026-07-26T00:00:00.000Z");
    vi.mocked(putClientSkuSliceUtil).mockResolvedValue({
      ok: true,
      status: "saved",
      date,
      productId: "air-1",
      stock: 4,
      price: 1.2,
    });
    const req = { params: { konkName: "air", skuId }, body } as never;
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

    await putClientSkuSliceController(req, res as never);

    expect(putClientSkuSliceUtil).toHaveBeenCalledWith({
      konkName: "air",
      skuId,
      sourceUrl: body.sourceUrl,
      html: body.html,
      cart: body.cart,
      date: undefined,
    });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      message: "Client sku slice saved successfully",
      data: {
        status: "saved",
        date,
        productId: "air-1",
        stock: 4,
        price: 1.2,
      },
    });
  });

  it("400 for inactive dojdevik", async () => {
    const req = {
      params: { konkName: "dojdevik", skuId },
      body: {
        sourceUrl: "https://dojdevik.com.ua/ua/p17705910-naduvnye-shary-pastel.html",
        html: `<html><body><span data-qaid="presence_data">В наявності</span></body></html>`,
        httpStatus: 404,
      },
    } as never;
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

    await putClientSkuSliceController(req, res as never);

    expect(putClientSkuSliceUtil).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("forwards httpStatus to util", async () => {
    const date = new Date("2026-07-26T00:00:00.000Z");
    vi.mocked(putClientSkuSliceUtil).mockResolvedValue({
      ok: true,
      status: "saved",
      date,
      productId: "air-1",
      stock: -1,
      price: -1,
    });
    const req = {
      params: { konkName: "air", skuId },
      body: {
        ...body,
        httpStatus: 404,
      },
    } as never;
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

    await putClientSkuSliceController(req, res as never);

    expect(putClientSkuSliceUtil).toHaveBeenCalledWith(
      expect.objectContaining({
        konkName: "air",
        skuId,
        httpStatus: 404,
      }),
    );
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it("200 on skipped uses skip message", async () => {
    const date = new Date("2026-07-26T00:00:00.000Z");
    vi.mocked(putClientSkuSliceUtil).mockResolvedValue({
      ok: true,
      status: "skipped",
      date,
      productId: "air-1",
      stock: 4,
      price: 1.2,
    });
    const req = { params: { konkName: "air", skuId }, body } as never;
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };

    await putClientSkuSliceController(req, res as never);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Client sku slice already valid, skipped" }),
    );
  });
});
