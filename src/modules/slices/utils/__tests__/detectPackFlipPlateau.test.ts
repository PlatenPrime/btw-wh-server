import { describe, expect, it } from "vitest";
import type { SeriesDay, SlicePoint } from "../detectPackFlipSpike.js";
import {
  dateMsToYmd,
  detectPackFlipPlateauSegments,
  detectStockLedPackJump,
  pickPlateauFactor,
  previewPackFlipFromAnchors,
  rescalePointByPackFactor,
  suggestedAnchorDatesForSegments,
} from "../detectPackFlipPlateau.js";

function pt(stock: number, price: number): SlicePoint {
  return { stock, price };
}

function series(points: (SlicePoint | null)[]): SeriesDay[] {
  const start = Date.UTC(2026, 11, 20);
  return points.map((point, i) => ({
    dateMs: start + i * 24 * 60 * 60 * 1000,
    point,
  }));
}

describe("dateMsToYmd", () => {
  it("formats UTC midnight as YYYY-MM-DD", () => {
    expect(dateMsToYmd(Date.UTC(2026, 11, 20))).toBe("2026-12-20");
  });
});

describe("detectStockLedPackJump", () => {
  it("detects pack miss with discount: stock/12, price not exactly *12", () => {
    expect(detectStockLedPackJump(pt(3864, 6.27), pt(322, 63.92))).toEqual({
      factor: 12,
      currStockScaledUp: false,
    });
  });

  it("detects classic inverse jump", () => {
    expect(detectStockLedPackJump(pt(100, 100), pt(10000, 1))).toEqual({
      factor: 100,
      currStockScaledUp: true,
    });
  });

  it("does not treat sales or restock as a jump", () => {
    expect(detectStockLedPackJump(pt(100, 100), pt(90, 100))).toBeNull();
    expect(detectStockLedPackJump(pt(100, 100), pt(200, 100))).toBeNull();
    expect(detectStockLedPackJump(pt(100, 10), pt(90, 8))).toBeNull();
  });

  it("accepts sales-shifted stock ratio within plateau tolerance", () => {
    expect(detectStockLedPackJump(pt(2046, 3.92), pt(322, 19.74))).toEqual({
      factor: 6,
      currStockScaledUp: false,
    });
  });

  it("rejects unusable points and non-integer stock jumps", () => {
    expect(detectStockLedPackJump(pt(-1, 6.27), pt(322, 63.92))).toBeNull();
    expect(detectStockLedPackJump(pt(100, 10), pt(40, 25))).toBeNull();
  });
});

describe("rescalePointByPackFactor", () => {
  it("multiplies pack stock and divides pack price", () => {
    expect(rescalePointByPackFactor(pt(322, 63.92), 12, false)).toEqual(pt(3864, 5.33));
    expect(rescalePointByPackFactor(pt(374, 79.9), 800, false)).toEqual(pt(299200, 0.1));
  });

  it("divides inflated stock and multiplies unit price", () => {
    expect(rescalePointByPackFactor(pt(10000, 1), 100, true)).toEqual(pt(100, 100));
  });

  it("returns null for unusable points or factor below 2", () => {
    expect(rescalePointByPackFactor(pt(-1, 1), 12, false)).toBeNull();
    expect(rescalePointByPackFactor(pt(322, 63.92), 1, false)).toBeNull();
  });
});

describe("pickPlateauFactor", () => {
  it("prefers the cleaner right-side integer when left sales shift the ratio", () => {
    expect(
      pickPlateauFactor(pt(2046, 3.92), pt(1932, 3.92), pt(322, 19.74), pt(322, 19.74), false),
    ).toBe(6);
  });

  it("falls back to the only available side", () => {
    expect(pickPlateauFactor(pt(3864, 6.27), null, pt(322, 63.92), pt(322, 63.92), false)).toBe(12);
    expect(pickPlateauFactor(null, pt(3864, 6.27), pt(322, 63.92), pt(322, 63.92), false)).toBe(12);
    expect(pickPlateauFactor(null, null, pt(322, 63.92), pt(322, 63.92), false)).toBeNull();
  });
});

describe("detectPackFlipPlateauSegments", () => {
  it("patches both days of a discounted pack plateau", () => {
    const segments = detectPackFlipPlateauSegments(
      series([pt(3864, 6.27), pt(322, 63.92), pt(322, 63.92), pt(3864, 6.27)]),
    );
    expect(segments).toHaveLength(1);
    expect(segments[0]).toMatchObject({
      kind: "inverse",
      startIndex: 1,
      endIndex: 2,
      factor: 12,
      leftAnchorIndex: 0,
      rightAnchorIndex: 3,
    });
    expect(segments[0]?.days.map((d) => d.patched)).toEqual([pt(3864, 5.33), pt(3864, 5.33)]);
  });

  it("patches factor-800 petal packs", () => {
    const segments = detectPackFlipPlateauSegments(
      series([pt(299200, 0.12), pt(374, 79.9), pt(374, 79.9), pt(299200, 0.12)]),
    );
    expect(segments[0]?.factor).toBe(800);
    expect(segments[0]?.days.map((d) => d.patched)).toEqual([pt(299200, 0.1), pt(299200, 0.1)]);
  });

  it("keeps intra-plateau pack sales after rescale", () => {
    const segments = detectPackFlipPlateauSegments(
      series([pt(2046, 3.92), pt(322, 19.74), pt(322, 19.74), pt(1932, 3.92)]),
    );
    expect(segments[0]?.factor).toBe(6);
    expect(segments[0]?.days.map((d) => d.patched.stock)).toEqual([1932, 1932]);
  });

  it("still restores a one-day classic inverse", () => {
    const segments = detectPackFlipPlateauSegments(
      series([pt(100, 100), pt(10000, 1), pt(100, 100)]),
    );
    expect(segments).toHaveLength(1);
    expect(segments[0]?.days[0]?.patched).toEqual(pt(100, 100));
  });

  it("marks an open plateau without return as ambiguous", () => {
    const segments = detectPackFlipPlateauSegments(series([pt(3864, 6.27), pt(322, 63.92)]));
    expect(segments).toEqual([
      expect.objectContaining({
        kind: "ambiguous",
        startIndex: 1,
        days: [],
      }),
    ]);
  });

  it("skips holes and does not treat them as anchors", () => {
    const segments = detectPackFlipPlateauSegments(
      series([pt(3864, 6.27), null, pt(322, 63.92), pt(322, 63.92), pt(3864, 6.27)]),
    );
    expect(segments).toHaveLength(1);
    expect(segments[0]).toMatchObject({
      kind: "inverse",
      startIndex: 2,
      endIndex: 3,
      leftAnchorIndex: 0,
      rightAnchorIndex: 4,
    });
  });

  it("does not flag ordinary sales", () => {
    expect(detectPackFlipPlateauSegments(series([pt(100, 100), pt(90, 100), pt(80, 100)]))).toEqual(
      [],
    );
  });

  it("does not treat the sandwich return day as a second segment", () => {
    const segments = detectPackFlipPlateauSegments(
      series([pt(3864, 6.27), pt(322, 63.92), pt(3864, 6.27), pt(322, 63.92), pt(3864, 6.27)]),
    );
    expect(segments).toHaveLength(2);
    expect(segments.map((s) => [s.startIndex, s.endIndex, s.rightAnchorIndex])).toEqual([
      [1, 1, 2],
      [3, 3, 4],
    ]);
  });
});

describe("previewPackFlipFromAnchors", () => {
  it("suggests neighbor anchors and rescales after confirmation", () => {
    const days = series([pt(3864, 6.27), pt(322, 63.92), pt(322, 63.92), pt(3864, 6.27)]);
    const suggested = previewPackFlipFromAnchors(days);
    expect(suggested.suggestedAnchorDates).toEqual(["2026-12-20", "2026-12-23"]);
    expect(suggested.days.filter((d) => d.action === "rescale")).toHaveLength(2);

    const confirmed = previewPackFlipFromAnchors(days, ["2026-12-20"]);
    expect(confirmed.days.map((d) => d.action)).toEqual(["anchor", "rescale", "rescale", "keep"]);
    expect(confirmed.days[1]?.to).toEqual(pt(3864, 5.33));
  });

  it("does not rescale when confirmed anchors miss the segment", () => {
    const days = series([
      pt(3864, 6.27),
      pt(322, 63.92),
      pt(322, 63.92),
      pt(3864, 6.27),
      pt(3864, 6.27),
    ]);
    const preview = previewPackFlipFromAnchors(days, ["2026-12-24"]);
    expect(preview.days.every((d) => d.action !== "rescale")).toBe(true);
  });

  it("resolves an open plateau when the operator confirms the existing anchor", () => {
    const days = series([pt(3864, 6.27), pt(322, 63.92), pt(322, 63.92)]);
    const preview = previewPackFlipFromAnchors(days, ["2026-12-20"]);
    expect(preview.segments[0]?.kind).toBe("inverse");
    expect(preview.days.filter((d) => d.action === "rescale")).toHaveLength(2);
  });

  it("marks holes as skip and does not rescale them", () => {
    const days = series([pt(3864, 6.27), null, pt(322, 63.92), pt(3864, 6.27)]);
    const preview = previewPackFlipFromAnchors(days);
    expect(preview.days[1]).toMatchObject({ action: "skip", from: null, to: null });
    expect(preview.days[2]?.action).toBe("rescale");
  });
});

describe("suggestedAnchorDatesForSegments", () => {
  it("returns unique sorted neighbor dates", () => {
    const days = series([pt(100, 100), pt(10000, 1), pt(100, 100)]);
    const segments = detectPackFlipPlateauSegments(days);
    expect(suggestedAnchorDatesForSegments(days, segments)).toEqual(["2026-12-20", "2026-12-22"]);
  });
});
