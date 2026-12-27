import { describe, expect, it } from "vitest";
import { parseRescalePartymallSlicePacksCliArgs } from "../parseRescalePartymallSlicePacksCliArgs.js";

describe("parseRescalePartymallSlicePacksCliArgs", () => {
  const now = new Date("2026-12-27T12:00:00.000Z");

  it("defaults to dry-run until today", () => {
    const r = parseRescalePartymallSlicePacksCliArgs([], now);
    expect(r.apply).toBe(false);
    expect(r.until.toISOString().startsWith("2026-12-27")).toBe(true);
    expect(r.from).toBeUndefined();
  });

  it("parses apply/from/until", () => {
    const r = parseRescalePartymallSlicePacksCliArgs(
      ["--apply", "--from", "2026-12-01", "--until", "2026-12-20"],
      now,
    );
    expect(r.apply).toBe(true);
    expect(r.from?.toISOString().startsWith("2026-12-01")).toBe(true);
    expect(r.until.toISOString().startsWith("2026-12-20")).toBe(true);
  });

  it("rejects inverted range and unknown flags", () => {
    expect(() =>
      parseRescalePartymallSlicePacksCliArgs(
        ["--from", "2026-12-21", "--until", "2026-12-20"],
        now,
      ),
    ).toThrow(/--from must be <= --until/);
    expect(() => parseRescalePartymallSlicePacksCliArgs(["--nope"], now)).toThrow(
      /Unknown argument/,
    );
    expect(() => parseRescalePartymallSlicePacksCliArgs(["--until"], now)).toThrow(
      /--until requires a value/,
    );
    expect(() => parseRescalePartymallSlicePacksCliArgs(["--from"], now)).toThrow(
      /--from requires a value/,
    );
    expect(() => parseRescalePartymallSlicePacksCliArgs(["--until", "27-12-2026"], now)).toThrow(
      /--until must be YYYY-MM-DD/,
    );
  });
});
