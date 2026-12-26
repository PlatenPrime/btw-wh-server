import { beforeEach, describe, expect, it, vi } from "vitest";
import { toSliceDate } from "../../../../../../utils/sliceDate.js";
import { putClientSkuSliceUtil } from "../putAirClientSkuSliceUtil.js";

vi.mock(
  "../../../../../browser/air/utils/air-product-page-from-html/readAirProductFromHtml.js",
  () => ({
    readAirProductFromHtml: vi.fn(),
  }),
);
vi.mock(
  "../../../../../browser/promua/read-promua-client-slice-from-html/readPromUaClientSliceFromHtml.js",
  () => ({
    readPromUaClientSliceFromHtml: vi.fn(),
  }),
);
vi.mock("../../../../../skus/models/Sku.js", () => ({
  Sku: { findById: vi.fn() },
}));
vi.mock("../../../../../skugrs/models/Skugr.js", () => ({
  Skugr: { exists: vi.fn() },
}));
vi.mock("../../../../utils/skuSliceMonthStore.js", () => ({
  getDayPoint: vi.fn(),
  upsertDayPoint: vi.fn(),
}));
vi.mock("../../../../utils/skuSliceDayMetaStore.js", () => ({
  ensureSkuSliceDayMeta: vi.fn(),
}));
vi.mock("../../../../../sku-reporting/utils/scheduleAfterSkuSliceStockMutation.js", () => ({
  scheduleAfterSkuSliceStockMutation: vi.fn(),
}));
vi.mock("../../../../../skus/utils/maybeSetSkuArtikulIfEmpty.js", () => ({
  maybeSetSkuArtikulIfEmpty: vi.fn(),
}));

import { readPromUaClientSliceFromHtml } from "../../../../../browser/promua/read-promua-client-slice-from-html/readPromUaClientSliceFromHtml.js";
import { Sku } from "../../../../../skus/models/Sku.js";
import { maybeSetSkuArtikulIfEmpty } from "../../../../../skus/utils/maybeSetSkuArtikulIfEmpty.js";
import { Skugr } from "../../../../../skugrs/models/Skugr.js";
import { getDayPoint, upsertDayPoint } from "../../../../utils/skuSliceMonthStore.js";
import { ensureSkuSliceDayMeta } from "../../../../utils/skuSliceDayMetaStore.js";

describe("putClientSkuSliceUtil", () => {
  const now = new Date("2026-07-26T12:00:00.000Z");
  const sliceDate = toSliceDate(now);
  const skuId = "507f1f77bcf86cd799439011";
  const input = {
    skuId,
    konkName: "balun",
    sourceUrl: "https://balun.com.ua/ua/p1-x.html",
    html: "<html>ok</html>",
    cart: { quantity: 12, graphqlPrice: 1.5 },
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(Sku.findById).mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue({
          _id: skuId,
          konkName: "balun",
          productId: "balun-1",
          url: "https://balun.com.ua/ua/p1-x.html",
        }),
      }),
    } as never);
    vi.mocked(Skugr.exists).mockResolvedValue({ _id: "g1" } as never);
    vi.mocked(readPromUaClientSliceFromHtml).mockReturnValue({
      ok: true,
      stock: 12,
      price: 1.5,
      artikul: "01729",
    });
    vi.mocked(maybeSetSkuArtikulIfEmpty).mockResolvedValue(undefined);
    vi.mocked(ensureSkuSliceDayMeta).mockResolvedValue(undefined);
    vi.mocked(getDayPoint).mockResolvedValue(null);
    vi.mocked(upsertDayPoint).mockResolvedValue(undefined);
  });

  it("returns NOT_CLIENT_INGEST for unsupported konk", async () => {
    const result = await putClientSkuSliceUtil({ ...input, konkName: "yumi" }, now);
    expect(result).toMatchObject({ ok: false, code: "NOT_CLIENT_INGEST" });
  });

  it("returns KONK_MISMATCH when sku konk differs", async () => {
    vi.mocked(Sku.findById).mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue({
          _id: skuId,
          konkName: "dojdevik",
          productId: "dojdevik-1",
          url: input.sourceUrl,
        }),
      }),
    } as never);

    const result = await putClientSkuSliceUtil(input, now);
    expect(result).toMatchObject({ ok: false, code: "KONK_MISMATCH" });
  });

  it("returns PARSE_FAILED from Prom parser", async () => {
    vi.mocked(readPromUaClientSliceFromHtml).mockReturnValue({
      ok: false,
      code: "PARSE_FAILED",
      message: "HTML/cart did not contain valid stock/price",
    });

    const result = await putClientSkuSliceUtil(input, now);
    expect(result).toMatchObject({ ok: false, code: "PARSE_FAILED" });
  });

  it("returns CART_REQUIRED from Prom parser", async () => {
    vi.mocked(readPromUaClientSliceFromHtml).mockReturnValue({
      ok: false,
      code: "CART_REQUIRED",
      message: "In-stock Prom page requires cart outcome",
    });

    const result = await putClientSkuSliceUtil({ ...input, cart: undefined }, now);
    expect(result).toMatchObject({ ok: false, code: "CART_REQUIRED" });
  });

  it("saves Prom slice from parser outcome", async () => {
    const result = await putClientSkuSliceUtil(input, now);

    expect(readPromUaClientSliceFromHtml).toHaveBeenCalledWith({
      konkName: "balun",
      html: input.html,
      cart: input.cart,
    });
    expect(result).toEqual({
      ok: true,
      status: "saved",
      date: sliceDate,
      productId: "balun-1",
      stock: 12,
      price: 1.5,
    });
    expect(maybeSetSkuArtikulIfEmpty).toHaveBeenCalledWith(skuId, "01729");
    expect(upsertDayPoint).toHaveBeenCalledWith("balun", "balun-1", sliceDate, {
      stock: 12,
      price: 1.5,
    });
  });

  it("saves -1/-1 for HTTP 404 without parsing HTML", async () => {
    const result = await putClientSkuSliceUtil(
      {
        ...input,
        html: `<html><body><span data-qaid="presence_data">В наявності</span></body></html>`,
        cart: { quantity: 0, graphqlPrice: null },
        httpStatus: 404,
      },
      now,
    );

    expect(readPromUaClientSliceFromHtml).not.toHaveBeenCalled();
    expect(result).toEqual({
      ok: true,
      status: "saved",
      date: sliceDate,
      productId: "balun-1",
      stock: -1,
      price: -1,
    });
    expect(upsertDayPoint).toHaveBeenCalledWith("balun", "balun-1", sliceDate, {
      stock: -1,
      price: -1,
    });
  });
});
