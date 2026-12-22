import { describe, expect, it, vi } from "vitest";

vi.mock("../../../promua/promuaIdleMode.js", () => ({ PROMUA_IDLE_MODE: true }));
vi.mock("../../../promua/http/createPromUaImpitClient.js", () => ({
  createPromUaImpitClient: vi.fn(),
}));

import { getDojdevikStockData } from "../getDojdevikStockData.js";
import { createPromUaImpitClient } from "../../../promua/http/createPromUaImpitClient.js";

describe("getDojdevikStockData — PROMUA_IDLE_MODE", () => {
  it("returns -1/-1 without network", async () => {
    await expect(getDojdevikStockData("https://dojdevik.com.ua/ua/p1-x.html")).resolves.toEqual({
      stock: -1,
      price: -1,
    });
    expect(createPromUaImpitClient).not.toHaveBeenCalled();
  });
});
