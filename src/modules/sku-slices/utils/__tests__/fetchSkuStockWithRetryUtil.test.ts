import { beforeEach, describe, expect, it, vi } from "vitest";
import { BrowserOriginBlockedError } from "../../../browser/utils/browserOriginBlockedError.js";

vi.mock("../../../skus/utils/getSkuStockDataUtil.js", () => ({
  getSkuStockDataUtil: vi.fn(),
  UNSUPPORTED_KONK_CODE: "UNSUPPORTED_KONK",
}));
vi.mock("../../../../utils/delay.js", () => ({
  delay: vi.fn().mockResolvedValue(undefined),
}));

import { getSkuStockDataUtil } from "../../../skus/utils/getSkuStockDataUtil.js";
import { delay } from "../../../../utils/delay.js";
import { fetchSkuStockWithRetryUtil } from "../fetchSkuStockWithRetryUtil.js";

describe("fetchSkuStockWithRetryUtil", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("retries soft errors then returns", async () => {
    vi.mocked(getSkuStockDataUtil)
      .mockRejectedValueOnce(new Error("network"))
      .mockResolvedValueOnce({ stock: 2, price: 10 });
    await expect(fetchSkuStockWithRetryUtil("partymall", "partymall-1", "sid")).resolves.toEqual({
      stock: 2,
      price: 10,
    });
    expect(delay).toHaveBeenCalledWith(1000);
  });

  it("does not retry origin blocked", async () => {
    vi.mocked(getSkuStockDataUtil).mockRejectedValue(
      new BrowserOriginBlockedError("blocked", { httpStatus: 521 }),
    );
    await expect(
      fetchSkuStockWithRetryUtil("partymall", "partymall-1", "sid"),
    ).rejects.toBeInstanceOf(BrowserOriginBlockedError);
    expect(getSkuStockDataUtil).toHaveBeenCalledTimes(1);
  });

  it("throws after exhausting retries", async () => {
    vi.mocked(getSkuStockDataUtil).mockRejectedValue(new Error("network"));
    await expect(fetchSkuStockWithRetryUtil("partymall", "partymall-1", "sid")).rejects.toThrow(
      "network",
    );
    expect(getSkuStockDataUtil).toHaveBeenCalledTimes(3);
    expect(delay).toHaveBeenCalledWith(1000);
    expect(delay).toHaveBeenCalledWith(3000);
  });
});
