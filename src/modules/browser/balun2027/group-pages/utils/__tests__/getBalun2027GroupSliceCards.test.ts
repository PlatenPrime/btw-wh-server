import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getBalun2027GroupSliceCards } from "../getBalun2027GroupSliceCards.js";
import { fetchPageHtml } from "../../../../utils/fetchPageHtml.js";
import { sleep } from "../../../../utils/sleep.js";
import { getGroupSlicePageDelayMs } from "../../../../../slices/utils/competitorScrapeThrottle.js";

vi.mock("../../../../utils/fetchPageHtml.js");
vi.mock("../../../../utils/sleep.js", () => ({
  sleep: vi.fn(() => Promise.resolve()),
}));
vi.mock("../../../../../slices/utils/competitorScrapeThrottle.js", () => ({
  getGroupSlicePageDelayMs: vi.fn(() => 0),
}));

const FIXTURES_DIR = join(dirname(fileURLToPath(import.meta.url)), "../..");
const GROUP_URL = "https://balun.ua/action/autlet/";

function readFixture(name: string): string {
  return readFileSync(join(FIXTURES_DIR, name), "utf8");
}

describe("getBalun2027GroupSliceCards", () => {
  beforeEach(() => {
    vi.mocked(fetchPageHtml).mockReset();
    vi.mocked(sleep).mockClear();
    vi.mocked(getGroupSlicePageDelayMs).mockClear();
  });

  it("throws on invalid groupUrl", async () => {
    await expect(getBalun2027GroupSliceCards({ groupUrl: "not-a-url" })).rejects.toThrow();
  });

  it("throws on maxPages out of range", async () => {
    await expect(
      getBalun2027GroupSliceCards({ groupUrl: GROUP_URL, maxPages: 201 }),
    ).rejects.toThrow();
  });

  it("returns listing stock/price and uses groupSlicePage throttle", async () => {
    vi.mocked(fetchPageHtml).mockResolvedValue(readFixture("group-page-sale.txt"));

    const cards = await getBalun2027GroupSliceCards({ groupUrl: GROUP_URL, maxPages: 2 });

    expect(fetchPageHtml).toHaveBeenCalledWith(GROUP_URL, { konkName: "balun2027" });
    expect(cards).toEqual([
      expect.objectContaining({
        productId: "57010",
        stock: 100000,
        price: 22.9,
        artikul: "11845",
      }),
    ]);
    expect(getGroupSlicePageDelayMs).not.toHaveBeenCalled();
  });
});
