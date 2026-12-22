import { describe, expect, it, vi } from "vitest";

vi.mock("../../../promua/promuaIdleMode.js", () => ({ PROMUA_IDLE_MODE: true }));
vi.mock("../../../promua/http/createPromUaImpitClient.js", () => ({
  createPromUaImpitClient: vi.fn(),
}));

import { getBalunStockData } from "../getBalunStockData.js";
import { createPromUaImpitClient } from "../../../promua/http/createPromUaImpitClient.js";

describe("getBalunStockData — PROMUA_IDLE_MODE", () => {
  it("returns -1/-1 without network", async () => {
    await expect(getBalunStockData("https://balun.com.ua/ua/p1-x.html")).resolves.toEqual({
      stock: -1,
      price: -1,
    });
    expect(createPromUaImpitClient).not.toHaveBeenCalled();
  });

  it("returns -1/-1 even for invalid link", async () => {
    await expect(getBalunStockData("")).resolves.toEqual({ stock: -1, price: -1 });
  });
});
