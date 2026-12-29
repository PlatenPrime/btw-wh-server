import { describe, expect, it } from "vitest";
import {
  getNightSkuSliceKonkNames,
  getSkipScrapeKonkNames,
  GROUP_SLICE_SCRAPE_KONKS,
  IDLE_SLICE_KONKS,
  isCompensationScrapeKonk,
  isGroupSliceScrapeKonk,
  isIdleSliceKonk,
  isSkipScrapeKonk,
  isSkuSliceScrapeKonk,
  SKU_SLICE_SCRAPE_KONKS,
} from "../scrapeCompetitors.js";

describe("scrapeCompetitors", () => {
  it("lists group, sku, idle and skip konks explicitly", () => {
    expect([...GROUP_SLICE_SCRAPE_KONKS]).toEqual(["balun2027", "partymall", "svbum"]);
    expect([...SKU_SLICE_SCRAPE_KONKS]).toEqual(["perfect", "yumin", "sharte"]);
    expect([...IDLE_SLICE_KONKS]).toEqual(["air"]);
    expect(getSkipScrapeKonkNames()).toEqual(["yumi", "dojdevik", "balun"]);
  });

  it("builds night union without skip konks", () => {
    expect(getNightSkuSliceKonkNames()).toEqual([
      "balun2027",
      "partymall",
      "svbum",
      "perfect",
      "yumin",
      "sharte",
      "air",
    ]);
  });

  it("classifies names case-insensitively", () => {
    expect(isGroupSliceScrapeKonk(" Balun2027 ")).toBe(true);
    expect(isSkuSliceScrapeKonk("Perfect")).toBe(true);
    expect(isIdleSliceKonk(" AIR ")).toBe(true);
    expect(isSkipScrapeKonk("Yumi")).toBe(true);
    expect(isSkipScrapeKonk("balun")).toBe(true);
    expect(isCompensationScrapeKonk("svbum")).toBe(true);
    expect(isCompensationScrapeKonk("air")).toBe(false);
    expect(isCompensationScrapeKonk("yumi")).toBe(false);
  });
});
