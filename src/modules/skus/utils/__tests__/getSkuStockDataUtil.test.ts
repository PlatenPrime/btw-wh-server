import { beforeEach, describe, expect, it, vi } from "vitest";
import { Sku } from "../../models/Sku.js";
import { getAirStockData } from "../../../browser/air/utils/getAirStockData.js";
import { getSvbumStockData } from "../../../browser/svbum/utils/getSvbumStockData.js";
import { getPartymallStockData } from "../../../browser/partymall/utils/getPartymallStockData.js";
import { getBalun2027StockData } from "../../../browser/balun2027/utils/getBalun2027StockData.js";

vi.mock("../../../browser/air/utils/getAirStockData.js", () => ({
  getAirStockData: vi.fn(),
}));
vi.mock("../../../browser/yumi/utils/getYumiStockData.js", () => ({
  getYumiStockData: vi.fn(),
}));
vi.mock("../../../browser/yumin/utils/getYuminStockData.js", () => ({
  getYuminStockData: vi.fn(),
}));
vi.mock("../../../browser/sharte/utils/getSharteStockData.js", () => ({
  getSharteStockData: vi.fn(),
}));
vi.mock("../../../browser/perfect/utils/getPerfectStockData.js", () => ({
  getPerfectStockData: vi.fn(),
}));
vi.mock("../../../browser/svbum/utils/getSvbumStockData.js", () => ({
  getSvbumStockData: vi.fn(),
}));
vi.mock("../../../browser/partymall/utils/getPartymallStockData.js", () => ({
  getPartymallStockData: vi.fn(),
}));
vi.mock("../../../browser/balun2027/utils/getBalun2027StockData.js", () => ({
  getBalun2027StockData: vi.fn(),
}));
vi.mock("../maybeSetSkuArtikulIfEmpty.js", () => ({
  maybeSetSkuArtikulIfEmpty: vi.fn(),
}));

import { getSkuStockDataUtil, UNSUPPORTED_KONK_CODE } from "../getSkuStockDataUtil.js";
import { maybeSetSkuArtikulIfEmpty } from "../maybeSetSkuArtikulIfEmpty.js";

const mockGetAirStockData = vi.mocked(getAirStockData);
const mockGetSvbumStockData = vi.mocked(getSvbumStockData);
const mockGetPartymallStockData = vi.mocked(getPartymallStockData);
const mockGetBalun2027StockData = vi.mocked(getBalun2027StockData);
const mockMaybeSetSkuArtikulIfEmpty = vi.mocked(maybeSetSkuArtikulIfEmpty);

describe("getSkuStockDataUtil", () => {
  beforeEach(async () => {
    await Sku.deleteMany({});
    mockGetAirStockData.mockReset();
    mockGetSvbumStockData.mockReset();
    mockGetPartymallStockData.mockReset();
    mockGetBalun2027StockData.mockReset();
    mockMaybeSetSkuArtikulIfEmpty.mockReset();
    mockMaybeSetSkuArtikulIfEmpty.mockResolvedValue(undefined);
  });

  it("returns null when sku not found", async () => {
    const result = await getSkuStockDataUtil("000000000000000000000000");
    expect(result).toBeNull();
  });

  it("throws UNSUPPORTED_KONK for unknown konkName", async () => {
    const sku = await Sku.create({
      konkName: "unknown",
      prodName: "p",
      productId: "unknown-1",
      title: "X",
      url: "https://ex.com/x",
    });

    await expect(getSkuStockDataUtil(sku._id.toString())).rejects.toMatchObject({
      code: UNSUPPORTED_KONK_CODE,
    });
  });

  it("calls getAirStockData for air", async () => {
    mockGetAirStockData.mockResolvedValue({ stock: 4, price: 12.5, artikul: "SDR-120" });

    const sku = await Sku.create({
      konkName: "air",
      prodName: "p",
      productId: "air-stock-1",
      title: "Item",
      url: "https://air.com/item",
    });

    const result = await getSkuStockDataUtil(sku._id.toString());

    expect(mockGetAirStockData).toHaveBeenCalledWith("https://air.com/item");
    expect(result).toEqual({ stock: 4, price: 12.5 });
    expect(mockMaybeSetSkuArtikulIfEmpty).toHaveBeenCalledWith(sku._id.toString(), "SDR-120");
  });

  it("throws UNSUPPORTED_KONK for inactive balun", async () => {
    const sku = await Sku.create({
      konkName: "balun",
      prodName: "p",
      productId: "balun-stock-1",
      title: "Item",
      url: "https://balun.com/item",
    });

    await expect(getSkuStockDataUtil(sku._id.toString())).rejects.toMatchObject({
      code: UNSUPPORTED_KONK_CODE,
    });
  });

  it("uses -1 when getter omits price", async () => {
    mockGetAirStockData.mockResolvedValue({ stock: 2 } as never);

    const sku = await Sku.create({
      konkName: "air",
      prodName: "p",
      productId: "air-stock-2",
      title: "No price",
      url: "https://air.com/no-price",
    });

    const result = await getSkuStockDataUtil(sku._id.toString());
    expect(result).toEqual({ stock: 2, price: -1 });
  });

  it("calls getSvbumStockData for svbum", async () => {
    mockGetSvbumStockData.mockResolvedValue({ stock: 300, price: 3.93 });

    const sku = await Sku.create({
      konkName: "svbum",
      prodName: "p",
      productId: "svbum-stock-1",
      title: "Item",
      url: "https://sviatobum.ua/item",
    });

    const result = await getSkuStockDataUtil(sku._id.toString());

    expect(mockGetSvbumStockData).toHaveBeenCalledWith("https://sviatobum.ua/item");
    expect(result).toEqual({ stock: 300, price: 3.93 });
  });

  it("throws UNSUPPORTED_KONK for inactive dojdevik", async () => {
    const sku = await Sku.create({
      konkName: "dojdevik",
      prodName: "p",
      productId: "dojdevik-stock-1",
      title: "Item",
      url: "https://dojdevik.com.ua/ua/p17755382.html",
    });

    await expect(getSkuStockDataUtil(sku._id.toString())).rejects.toMatchObject({
      code: UNSUPPORTED_KONK_CODE,
    });
  });

  it("calls getPartymallStockData for partymall", async () => {
    mockGetPartymallStockData.mockResolvedValue({ stock: 23, price: 170.04 });

    const sku = await Sku.create({
      konkName: "partymall",
      prodName: "p",
      productId: "partymall-stock-1",
      title: "Item",
      url: "https://partymall.ua/vozdushnyje-shary-pastjel-bjelyj-10-25-sm-gemar",
    });

    const result = await getSkuStockDataUtil(sku._id.toString());

    expect(mockGetPartymallStockData).toHaveBeenCalledWith(
      "https://partymall.ua/vozdushnyje-shary-pastjel-bjelyj-10-25-sm-gemar",
    );
    expect(result).toEqual({ stock: 23, price: 170.04 });
  });

  it("calls getBalun2027StockData for balun2027", async () => {
    mockGetBalun2027StockData.mockResolvedValue({ stock: 189, price: 32.14 });

    const sku = await Sku.create({
      konkName: "balun2027",
      prodName: "p",
      productId: "balun2027-55282",
      title: "Item",
      url: "https://balun.ua/folgovana-kulka-figura-vedmedyk/",
    });

    const result = await getSkuStockDataUtil(sku._id.toString());

    expect(mockGetBalun2027StockData).toHaveBeenCalledWith(
      "https://balun.ua/folgovana-kulka-figura-vedmedyk/",
    );
    expect(result).toEqual({ stock: 189, price: 32.14 });
  });
});
