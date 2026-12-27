import { describe, expect, it } from "vitest";
import { postSkuSliceFillHolesSchema } from "../postSkuSliceFillHolesSchema.js";

describe("postSkuSliceFillHolesSchema", () => {
  it("parses YYYY-MM-DD and optional konkName", () => {
    const parsed = postSkuSliceFillHolesSchema.safeParse({
      dateFrom: "2026-09-01",
      dateTo: "2026-09-30",
      konkName: " Air ",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.konkName).toBe("air");
      expect(parsed.data.dateFrom.toISOString()).toBe("2026-09-01T00:00:00.000Z");
    }
  });

  it("accepts Date params persisted by Mongo", () => {
    const parsed = postSkuSliceFillHolesSchema.safeParse({
      dateFrom: new Date("2026-09-01T00:00:00.000Z"),
      dateTo: new Date("2026-09-02T00:00:00.000Z"),
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects inactive konkName", () => {
    expect(
      postSkuSliceFillHolesSchema.safeParse({
        dateFrom: "2026-09-01",
        dateTo: "2026-09-02",
        konkName: "dojdevik",
      }).success,
    ).toBe(false);
  });

  it("rejects inverted range, empty konkName and unknown fields", () => {
    expect(
      postSkuSliceFillHolesSchema.safeParse({
        dateFrom: "2026-09-10",
        dateTo: "2026-09-01",
      }).success,
    ).toBe(false);
    expect(
      postSkuSliceFillHolesSchema.safeParse({
        dateFrom: "2026-09-01",
        dateTo: "2026-09-02",
        konkName: "  ",
      }).success,
    ).toBe(false);
    expect(
      postSkuSliceFillHolesSchema.safeParse({
        dateFrom: "2026-09-01",
        dateTo: "2026-09-02",
        extra: true,
      }).success,
    ).toBe(false);
  });
});
