import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../partymall/skugr-pages/utils/getPartymallGroupSliceCards.js", () => ({
  getPartymallGroupSliceCards: vi.fn(),
}));

import { getPartymallGroupSliceCards } from "../../partymall/skugr-pages/utils/getPartymallGroupSliceCards.js";
import {
  fetchGroupSliceCardsByKonkName,
  UnsupportedKonkForGroupSliceError,
} from "../fetchGroupSliceCardsByKonkName.js";

describe("fetchGroupSliceCardsByKonkName", () => {
  beforeEach(() => {
    vi.mocked(getPartymallGroupSliceCards).mockReset();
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

  it("omits maxPages when caller did not pass it", async () => {
    vi.mocked(getPartymallGroupSliceCards).mockResolvedValue([]);
    await fetchGroupSliceCardsByKonkName("partymall", { groupUrl: "https://partymall.ua/g" });
    expect(getPartymallGroupSliceCards).toHaveBeenCalledWith({
      groupUrl: "https://partymall.ua/g",
    });
  });

  it("throws for unknown konk", async () => {
    await expect(
      fetchGroupSliceCardsByKonkName("perfect", { groupUrl: "https://e.com/g" }),
    ).rejects.toBeInstanceOf(UnsupportedKonkForGroupSliceError);
  });
});
