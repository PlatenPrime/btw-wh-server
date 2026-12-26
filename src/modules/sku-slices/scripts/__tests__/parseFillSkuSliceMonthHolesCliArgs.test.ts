import { describe, expect, it } from "vitest";
import { parseFillSkuSliceMonthHolesCliArgs } from "../parseFillSkuSliceMonthHolesCliArgs.js";

describe("parseFillSkuSliceMonthHolesCliArgs", () => {
  it("defaults to dry-run full history", () => {
    const r = parseFillSkuSliceMonthHolesCliArgs([]);
    expect(r.apply).toBe(false);
    expect(r.from).toBeUndefined();
    expect(r.to).toBeUndefined();
  });

  it("parses apply/from/to/konk", () => {
    const r = parseFillSkuSliceMonthHolesCliArgs([
      "--from",
      "2026-09-01",
      "--to",
      "2026-09-30",
      "--apply",
      "--konk",
      "Air",
    ]);
    expect(r.apply).toBe(true);
    expect(r.konkName).toBe("air");
    expect(r.from?.toISOString().startsWith("2026-09-01")).toBe(true);
    expect(r.to?.toISOString().startsWith("2026-09-30")).toBe(true);
  });

  it("requires from and to together", () => {
    expect(() => parseFillSkuSliceMonthHolesCliArgs(["--from", "2026-09-01"])).toThrow(
      /both --from and --to/,
    );
    expect(() => parseFillSkuSliceMonthHolesCliArgs(["--to", "2026-09-01"])).toThrow(
      /both --from and --to/,
    );
  });

  it("rejects inverted range and unknown flags", () => {
    expect(() =>
      parseFillSkuSliceMonthHolesCliArgs(["--from", "2026-09-10", "--to", "2026-09-01"]),
    ).toThrow(/--from must be <= --to/);
    expect(() => parseFillSkuSliceMonthHolesCliArgs(["--nope"])).toThrow(/Unknown argument/);
  });

  it("rejects missing flag values", () => {
    expect(() => parseFillSkuSliceMonthHolesCliArgs(["--konk"])).toThrow(/--konk requires a value/);
    expect(() =>
      parseFillSkuSliceMonthHolesCliArgs(["--from", "bad", "--to", "2026-09-01"]),
    ).toThrow(/YYYY-MM-DD/);
    expect(() => parseFillSkuSliceMonthHolesCliArgs(["--konk", "   "])).toThrow(
      /--konk requires a name/,
    );
    expect(() => parseFillSkuSliceMonthHolesCliArgs(["--from"])).toThrow(/--from requires a value/);
    expect(() => parseFillSkuSliceMonthHolesCliArgs(["--to"])).toThrow(/--to requires a value/);
  });
});
