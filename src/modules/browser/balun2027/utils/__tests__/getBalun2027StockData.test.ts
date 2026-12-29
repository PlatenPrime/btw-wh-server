import { beforeEach, describe, expect, it, vi } from "vitest";
import { getBalun2027StockData } from "../getBalun2027StockData.js";
import { fetchPageHtml } from "../../../utils/fetchPageHtml.js";
import { BALUN2027_NEGATIVE_OUTCOME } from "../balun2027-product-types/balun2027ProductInfo.js";

vi.mock("../../../utils/fetchPageHtml.js", () => ({
  fetchPageHtml: vi.fn(),
}));

const SIMPLE_HTML = `<!DOCTYPE html><html><body>
<h1>Item</h1>
<div id="uid_product" product_id="55518">
  <span class="avail" _count_avail="189">В наявності</span>
  <div class="block_price"><span class="price"><b is_money="">32.14</b></span></div>
  <div class="code_plate">Код: <b>02064</b></div>
</div>
</body></html>`;

describe("getBalun2027StockData", () => {
  beforeEach(() => {
    vi.mocked(fetchPageHtml).mockReset();
  });

  it("throws on empty or non-string link", async () => {
    await expect(getBalun2027StockData("")).rejects.toThrow(
      "Link is required and must be a string",
    );
    await expect(getBalun2027StockData(null as unknown as string)).rejects.toThrow(
      "Link is required and must be a string",
    );
  });

  it("returns -1,-1 on network error", async () => {
    vi.mocked(fetchPageHtml).mockRejectedValue(new Error("Network error"));
    await expect(getBalun2027StockData("https://balun.ua/p")).resolves.toEqual(
      BALUN2027_NEGATIVE_OUTCOME,
    );
  });

  it("parses fetchPageHtml with konkName balun2027", async () => {
    vi.mocked(fetchPageHtml).mockResolvedValue(SIMPLE_HTML);
    const result = await getBalun2027StockData("https://balun.ua/p");
    expect(fetchPageHtml).toHaveBeenCalledWith("https://balun.ua/p", { konkName: "balun2027" });
    expect(result).toMatchObject({ stock: 189, price: 32.14, artikul: "02064" });
  });
});
