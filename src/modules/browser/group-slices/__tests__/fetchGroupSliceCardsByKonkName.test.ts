import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../partymall/skugr-pages/utils/getPartymallGroupSliceCards.js", () => ({
  getPartymallGroupSliceCards: vi.fn(),
}));
vi.mock("../../svbum/group-pages/utils/getSvbumGroupSliceCards.js", () => ({
  getSvbumGroupSliceCards: vi.fn(),
}));
vi.mock("../../balun2027/group-pages/utils/getBalun2027GroupSliceCards.js", () => ({
  getBalun2027GroupSliceCards: vi.fn(),
}));

import { getPartymallGroupSliceCards } from "../../partymall/skugr-pages/utils/getPartymallGroupSliceCards.js";
import { getSvbumGroupSliceCards } from "../../svbum/group-pages/utils/getSvbumGroupSliceCards.js";
import { getBalun2027GroupSliceCards } from "../../balun2027/group-pages/utils/getBalun2027GroupSliceCards.js";
import {
  fetchGroupSliceCardsByKonkName,
  UnsupportedKonkForGroupSliceError,
} from "../fetchGroupSliceCardsByKonkName.js";

describe("fetchGroupSliceCardsByKonkName", () => {
  beforeEach(() => {
    vi.mocked(getPartymallGroupSliceCards).mockReset();
    vi.mocked(getSvbumGroupSliceCards).mockReset();
    vi.mocked(getBalun2027GroupSliceCards).mockReset();
  });

  it("dispatches to partymall slice listing and maps stock/price", async () => {
    vi.mocked(getPartymallGroupSliceCards).mockResolvedValue([
      {
        productId: "1064",
        title: "A",
        url: "https://partymall.ua/a",
        imageUrl: "https://partymall.ua/a.webp",
        stock: 4,
        price: 171.6,
      },
    ]);

    const result = await fetchGroupSliceCardsByKonkName("PartyMall", {
      groupUrl: "https://partymall.ua/g",
      maxPages: 3,
    });

    expect(getPartymallGroupSliceCards).toHaveBeenCalledWith({
      groupUrl: "https://partymall.ua/g",
      maxPages: 3,
    });
    expect(result).toEqual([
      {
        productId: "1064",
        title: "A",
        url: "https://partymall.ua/a",
        imageUrl: "https://partymall.ua/a.webp",
        stock: 4,
        price: 171.6,
      },
    ]);
  });

  it("dispatches to svbum slice listing and maps stock/price", async () => {
    vi.mocked(getSvbumGroupSliceCards).mockResolvedValue([
      {
        productId: "10881",
        title: "B",
        url: "https://sviatobum.ua/b",
        imageUrl: "https://sviatobum.ua/b.webp",
        stock: 270,
        price: 14.46,
      },
    ]);

    const result = await fetchGroupSliceCardsByKonkName("SvBum", {
      groupUrl: "https://sviatobum.ua/g",
      maxPages: 2,
    });

    expect(getSvbumGroupSliceCards).toHaveBeenCalledWith({
      groupUrl: "https://sviatobum.ua/g",
      maxPages: 2,
    });
    expect(result).toEqual([
      {
        productId: "10881",
        title: "B",
        url: "https://sviatobum.ua/b",
        imageUrl: "https://sviatobum.ua/b.webp",
        stock: 270,
        price: 14.46,
      },
    ]);
  });

  it("dispatches to balun2027 slice listing and maps artikul", async () => {
    vi.mocked(getBalun2027GroupSliceCards).mockResolvedValue([
      {
        productId: "55518",
        title: "C",
        url: "https://balun.ua/c",
        imageUrl: "https://balun.ua/media/c.jpg",
        stock: 100000,
        price: 25.32,
        artikul: " 02372 ",
      },
    ]);

    const result = await fetchGroupSliceCardsByKonkName("Balun2027", {
      groupUrl: "https://balun.ua/g",
      maxPages: 49,
    });

    expect(getBalun2027GroupSliceCards).toHaveBeenCalledWith({
      groupUrl: "https://balun.ua/g",
      maxPages: 49,
    });
    expect(result).toEqual([
      {
        productId: "55518",
        title: "C",
        url: "https://balun.ua/c",
        imageUrl: "https://balun.ua/media/c.jpg",
        stock: 100000,
        price: 25.32,
        artikul: "02372",
      },
    ]);
  });

  it("omits maxPages when caller did not pass it", async () => {
    vi.mocked(getPartymallGroupSliceCards).mockResolvedValue([]);
    await fetchGroupSliceCardsByKonkName("partymall", { groupUrl: "https://partymall.ua/g" });
    expect(getPartymallGroupSliceCards).toHaveBeenCalledWith({
      groupUrl: "https://partymall.ua/g",
    });

    vi.mocked(getSvbumGroupSliceCards).mockResolvedValue([]);
    await fetchGroupSliceCardsByKonkName("svbum", { groupUrl: "https://sviatobum.ua/g" });
    expect(getSvbumGroupSliceCards).toHaveBeenCalledWith({
      groupUrl: "https://sviatobum.ua/g",
    });
  });

  it("throws for unknown konk", async () => {
    await expect(
      fetchGroupSliceCardsByKonkName("perfect", { groupUrl: "https://e.com/g" }),
    ).rejects.toBeInstanceOf(UnsupportedKonkForGroupSliceError);
  });
});
