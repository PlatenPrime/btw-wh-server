import { describe, expect, it } from "vitest";
import {
  compensationExcludedCompetitors,
  excludedCompetitors,
  getCompensationExcludedCompetitorSet,
  getExcludedCompetitorSet,
  normalizeCompetitorName,
} from "../excludedCompetitors.js";

describe("normalizeCompetitorName", () => {
  it("trims and lowercases", () => {
    expect(normalizeCompetitorName(" Yumi ")).toBe("yumi");
    expect(normalizeCompetitorName("AIR")).toBe("air");
  });
});

describe("getExcludedCompetitorSet", () => {
  it("returns normalized names for skuSlices without air", () => {
    const set = getExcludedCompetitorSet("skuSlices");

    expect(set).toEqual(new Set(["yumi"]));
    expect(set.has("air")).toBe(false);
    expect(set.has("balun")).toBe(false);
    expect(set.has("dojdevik")).toBe(false);
  });

  it("reflects excludedCompetitors config", () => {
    const expected = new Set(
      excludedCompetitors.skuSlices.map((name) => normalizeCompetitorName(name)),
    );
    expect(getExcludedCompetitorSet("skuSlices")).toEqual(expected);
  });
});

describe("getCompensationExcludedCompetitorSet", () => {
  it("skuSlices unions yumi (cron) and idle client-ingest konks", () => {
    expect(getCompensationExcludedCompetitorSet("skuSlices")).toEqual(
      new Set(["yumi", "air", "balun", "dojdevik"]),
    );
    expect(getExcludedCompetitorSet("skuSlices").has("air")).toBe(false);
  });

  it("reflects union of both configs", () => {
    const expected = new Set(
      [...excludedCompetitors.skuSlices, ...compensationExcludedCompetitors.skuSlices].map((name) =>
        normalizeCompetitorName(name),
      ),
    );
    expect(getCompensationExcludedCompetitorSet("skuSlices")).toEqual(expected);
  });
});
