import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../browser/group-slices/fetchGroupSliceCardsByKonkName.js", () => ({
  fetchGroupSliceCardsByKonkName: vi.fn(),
}));
vi.mock("../../../../utils/delay.js", () => ({
  delay: vi.fn().mockResolvedValue(undefined),
}));

import { fetchGroupSliceCardsByKonkName } from "../../../browser/group-slices/fetchGroupSliceCardsByKonkName.js";
import { delay } from "../../../../utils/delay.js";
import { fetchGroupSliceCardsWithRetry } from "../fetchGroupSliceCardsWithRetry.js";

describe("fetchGroupSliceCardsWithRetry", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns cards on first success", async () => {
    vi.mocked(fetchGroupSliceCardsByKonkName).mockResolvedValue([
      {
        productId: "1",
        title: "A",
        url: "https://partymall.ua/a",
        imageUrl: "https://partymall.ua/a.webp",
        stock: 1,
        price: 10,
      },
    ]);
    const cards = await fetchGroupSliceCardsWithRetry("partymall", "https://partymall.ua/g");
    expect(cards).toHaveLength(1);
    expect(delay).not.toHaveBeenCalled();
  });

  it("retries after failure then succeeds", async () => {
    vi.mocked(fetchGroupSliceCardsByKonkName)
      .mockRejectedValueOnce(new Error("network"))
      .mockResolvedValueOnce([]);
    await fetchGroupSliceCardsWithRetry("partymall", "https://partymall.ua/g");
    expect(fetchGroupSliceCardsByKonkName).toHaveBeenCalledTimes(2);
    expect(delay).toHaveBeenCalledWith(1000);
  });

  it("throws after three failed attempts", async () => {
    vi.mocked(fetchGroupSliceCardsByKonkName).mockRejectedValue(new Error("network"));
    await expect(
      fetchGroupSliceCardsWithRetry("partymall", "https://partymall.ua/g"),
    ).rejects.toThrow("network");
    expect(fetchGroupSliceCardsByKonkName).toHaveBeenCalledTimes(3);
    expect(delay).toHaveBeenCalledWith(1000);
    expect(delay).toHaveBeenCalledWith(3000);
  });

  it("retries ORIGIN_BLOCKED before throwing", async () => {
    const { BrowserOriginBlockedError } =
      await import("../../../browser/utils/browserOriginBlockedError.js");
    vi.mocked(fetchGroupSliceCardsByKonkName).mockRejectedValue(
      new BrowserOriginBlockedError("blocked", { httpStatus: 520 }),
    );
    await expect(
      fetchGroupSliceCardsWithRetry("partymall", "https://partymall.ua/g"),
    ).rejects.toBeInstanceOf(BrowserOriginBlockedError);
    expect(fetchGroupSliceCardsByKonkName).toHaveBeenCalledTimes(3);
  });
});
