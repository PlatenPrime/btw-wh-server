import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getBalun2027GroupPagesProducts } from "../getBalun2027GroupPagesProducts.js";
import { fetchPageHtml } from "../../../../utils/fetchPageHtml.js";
import { sleep } from "../../../../utils/sleep.js";
import { getGroupPagesThrottleDelayMs } from "../../../../group-pages/config/groupPagesThrottle.js";

vi.mock("../../../../utils/fetchPageHtml.js");
vi.mock("../../../../utils/sleep.js", () => ({
  sleep: vi.fn(() => Promise.resolve()),
}));
vi.mock("../../../../group-pages/config/groupPagesThrottle.js", () => ({
  getGroupPagesThrottleDelayMs: vi.fn(() => 0),
}));

const FIXTURES_DIR = join(dirname(fileURLToPath(import.meta.url)), "../..");
const GROUP_URL = "https://balun.ua/folgovani-kulky/kulky-cyfry/";
const PAGE2 = "https://balun.ua/folgovani-kulky/kulky-cyfry/?page=2";

function readFixture(name: string): string {
  return readFileSync(join(FIXTURES_DIR, name), "utf8");
}

describe("getBalun2027GroupPagesProducts", () => {
  beforeEach(() => {
    vi.mocked(fetchPageHtml).mockReset();
    vi.mocked(sleep).mockClear();
    vi.mocked(getGroupPagesThrottleDelayMs).mockClear();
  });

  it("throws on invalid groupUrl", async () => {
    await expect(getBalun2027GroupPagesProducts({ groupUrl: "not-a-url" })).rejects.toThrow();
  });

  it("throws on maxPages out of range", async () => {
    await expect(
      getBalun2027GroupPagesProducts({ groupUrl: GROUP_URL, maxPages: 0 }),
    ).rejects.toThrow();
    await expect(
      getBalun2027GroupPagesProducts({ groupUrl: GROUP_URL, maxPages: 201 }),
    ).rejects.toThrow();
  });

  it("crawls pager pages via fetchPageHtml balun2027 and returns fill identity", async () => {
    const page1 = readFixture("group-page-in-stock.txt");
    const page2 = `${readFixture("group-page-oos.txt").replace(
      /<div id="uid_pager">[\s\S]*<\/div>/,
      `<div id="uid_pager"><a href="${PAGE2}" class="active">2</a></div>`,
    )}`;
    vi.mocked(fetchPageHtml).mockImplementation(async (url: string) => {
      if (url === GROUP_URL) return page1;
      if (url === PAGE2) return page2;
      throw new Error(`unexpected ${url}`);
    });

    const products = await getBalun2027GroupPagesProducts({ groupUrl: GROUP_URL });

    expect(fetchPageHtml).toHaveBeenCalledWith(GROUP_URL, { konkName: "balun2027" });
    expect(fetchPageHtml).toHaveBeenCalledWith(PAGE2, { konkName: "balun2027" });
    expect(products.map((p) => p.productId)).toEqual(["55518", "54665"]);
    expect(products[0]?.artikul).toBe("02372");
    expect(getGroupPagesThrottleDelayMs).toHaveBeenCalledWith("balun2027");
  });
});
