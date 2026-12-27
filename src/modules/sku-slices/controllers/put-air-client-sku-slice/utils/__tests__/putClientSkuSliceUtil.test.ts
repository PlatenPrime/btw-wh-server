import { beforeEach, describe, expect, it, vi } from "vitest";
import { putClientSkuSliceUtil } from "../putAirClientSkuSliceUtil.js";

vi.mock(
  "../../../../../browser/air/utils/air-product-page-from-html/readAirProductFromHtml.js",
  () => ({
    readAirProductFromHtml: vi.fn(),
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

import { upsertDayPoint } from "../../../../utils/skuSliceMonthStore.js";

describe("putClientSkuSliceUtil", () => {
  const now = new Date("2026-07-26T12:00:00.000Z");
  const input = {
    skuId: "507f1f77bcf86cd799439011",
    konkName: "balun",
    sourceUrl: "https://balun.com.ua/ua/p1-x.html",
    html: "<html>ok</html>",
    cart: { quantity: 12, graphqlPrice: 1.5 },
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns NOT_CLIENT_INGEST for unsupported konk", async () => {
    const result = await putClientSkuSliceUtil({ ...input, konkName: "yumi" }, now);
    expect(result).toMatchObject({ ok: false, code: "NOT_CLIENT_INGEST" });
  });

  it("returns NOT_CLIENT_INGEST for inactive balun and dojdevik", async () => {
    expect(await putClientSkuSliceUtil(input, now)).toMatchObject({
      ok: false,
      code: "NOT_CLIENT_INGEST",
    });
    expect(await putClientSkuSliceUtil({ ...input, konkName: "dojdevik" }, now)).toMatchObject({
      ok: false,
      code: "NOT_CLIENT_INGEST",
    });
    expect(upsertDayPoint).not.toHaveBeenCalled();
  });
});
