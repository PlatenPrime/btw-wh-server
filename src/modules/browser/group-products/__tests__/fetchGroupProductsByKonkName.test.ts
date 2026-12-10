import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  fetchGroupProductsByKonkName,
  UnsupportedKonkForGroupProductsError,
} from "../fetchGroupProductsByKonkName.js";

vi.mock("../../air/group-pages/utils/getAirGroupPagesProducts.js", () => ({
  getAirGroupPagesProducts: vi.fn(),
}));
vi.mock("../../balun/group-pages/utils/getBalunGroupPagesProducts.js", () => ({
  getBalunGroupPagesProducts: vi.fn(),
}));
vi.mock("../../perfect/group-pages/utils/getPerfectGroupPagesProducts.js", () => ({
  getPerfectGroupPagesProducts: vi.fn(),
}));
vi.mock("../../sharte/group-pages/utils/getSharteGroupPagesProducts.js", () => ({
  getSharteGroupPagesProducts: vi.fn(),
}));
vi.mock("../../yumi/group-pages/utils/getYumiGroupPagesProducts.js", () => ({
  getYumiGroupPagesProducts: vi.fn(),
}));
vi.mock("../../yumin/group-pages/utils/getYuminGroupPagesProducts.js", () => ({
  getYuminGroupPagesProducts: vi.fn(),
}));
vi.mock("../../svbum/group-pages/utils/getSvbumGroupPagesProducts.js", () => ({
  getSvbumGroupPagesProducts: vi.fn(),
}));
vi.mock("../../dojdevik/group-pages/utils/getDojdevikGroupPagesProducts.js", () => ({
  getDojdevikGroupPagesProducts: vi.fn(),
}));
vi.mock("../../partymall/skugr-pages/utils/getPartymallGroupPagesProducts.js", () => ({
  getPartymallGroupPagesProducts: vi.fn(),
}));

import { getYumiGroupPagesProducts } from "../../yumi/group-pages/utils/getYumiGroupPagesProducts.js";
import { getYuminGroupPagesProducts } from "../../yumin/group-pages/utils/getYuminGroupPagesProducts.js";
import { getAirGroupPagesProducts } from "../../air/group-pages/utils/getAirGroupPagesProducts.js";
import { getSvbumGroupPagesProducts } from "../../svbum/group-pages/utils/getSvbumGroupPagesProducts.js";
import { getDojdevikGroupPagesProducts } from "../../dojdevik/group-pages/utils/getDojdevikGroupPagesProducts.js";
import { getPartymallGroupPagesProducts } from "../../partymall/skugr-pages/utils/getPartymallGroupPagesProducts.js";

const sampleRow = {
  title: "Product A",
  url: "https://example.com/p/1",
  imageUrl: "https://cdn.example/img.jpg",
  productId: "101",
};

describe("fetchGroupProductsByKonkName", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("dispatches to yumi fetcher (case-insensitive)", async () => {
    vi.mocked(getYumiGroupPagesProducts).mockResolvedValue([sampleRow]);

    const result = await fetchGroupProductsByKonkName("YUMI", {
      groupUrl: "https://yumi.example/group",
      maxPages: 2,
    });

    expect(getYumiGroupPagesProducts).toHaveBeenCalledWith({
      groupUrl: "https://yumi.example/group",
      maxPages: 2,
    });
    expect(result).toEqual([sampleRow]);
  });

  it("dispatches to air fetcher", async () => {
    vi.mocked(getAirGroupPagesProducts).mockResolvedValue([sampleRow]);

    const result = await fetchGroupProductsByKonkName("air", {
      groupUrl: "https://air.example/group",
    });

    expect(getAirGroupPagesProducts).toHaveBeenCalledWith({
      groupUrl: "https://air.example/group",
    });
    expect(result).toEqual([sampleRow]);
  });

  it("dispatches to svbum fetcher", async () => {
    vi.mocked(getSvbumGroupPagesProducts).mockResolvedValue([sampleRow]);

    const result = await fetchGroupProductsByKonkName("SVBUM", {
      groupUrl: "https://sviatobum.ua/povitryani-kuli/lateksni-kulki/?ocf=abc",
      maxPages: 3,
    });

    expect(getSvbumGroupPagesProducts).toHaveBeenCalledWith({
      groupUrl: "https://sviatobum.ua/povitryani-kuli/lateksni-kulki/?ocf=abc",
      maxPages: 3,
    });
    expect(result).toEqual([sampleRow]);
  });

  it("dispatches to dojdevik fetcher", async () => {
    vi.mocked(getDojdevikGroupPagesProducts).mockResolvedValue([sampleRow]);

    const result = await fetchGroupProductsByKonkName("Dojdevik", {
      groupUrl: "https://dojdevik.com.ua/ua/g4092193",
      maxPages: 2,
    });

    expect(getDojdevikGroupPagesProducts).toHaveBeenCalledWith({
      groupUrl: "https://dojdevik.com.ua/ua/g4092193",
      maxPages: 2,
    });
    expect(result).toEqual([sampleRow]);
  });

  it("dispatches to partymall fetcher", async () => {
    vi.mocked(getPartymallGroupPagesProducts).mockResolvedValue([sampleRow]);

    const result = await fetchGroupProductsByKonkName("PartyMall", {
      groupUrl:
        "https://partymall.ua/vozdushnyje-shary/lateksnye-shary-145712766/kruglye-bez-risunka-145712629/belbal-1?ocf=abc",
      maxPages: 2,
    });

    expect(getPartymallGroupPagesProducts).toHaveBeenCalledWith({
      groupUrl:
        "https://partymall.ua/vozdushnyje-shary/lateksnye-shary-145712766/kruglye-bez-risunka-145712629/belbal-1?ocf=abc",
      maxPages: 2,
    });
    expect(result).toEqual([sampleRow]);
  });

  it("forwards trimmed yumin artikul", async () => {
    vi.mocked(getYuminGroupPagesProducts).mockResolvedValue([
      { ...sampleRow, artikul: "  G90-001  " },
    ]);

    const result = await fetchGroupProductsByKonkName("yumin", {
      groupUrl: "https://yumi.market/api/products?category_id=1",
    });

    expect(result).toEqual([{ ...sampleRow, artikul: "G90-001" }]);
  });

  it("omits a blank yumin artikul", async () => {
    vi.mocked(getYuminGroupPagesProducts).mockResolvedValue([{ ...sampleRow, artikul: "   " }]);

    const result = await fetchGroupProductsByKonkName("yumin", {
      groupUrl: "https://yumi.market/api/products?category_id=1",
    });

    expect(result).toEqual([sampleRow]);
    expect(result[0]).not.toHaveProperty("artikul");
  });

  it("throws UnsupportedKonkForGroupProductsError for unknown konk", async () => {
    await expect(
      fetchGroupProductsByKonkName("unknown-shop", {
        groupUrl: "https://example.com/group",
      }),
    ).rejects.toThrow(UnsupportedKonkForGroupProductsError);

    await expect(
      fetchGroupProductsByKonkName("unknown-shop", {
        groupUrl: "https://example.com/group",
      }),
    ).rejects.toThrow(/not implemented for konkName: unknown-shop/);
  });
});
