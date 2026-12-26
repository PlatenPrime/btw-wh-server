import { describe, expect, it } from "vitest";
import { API_TASK_KIND_DEFINITIONS, getApiTaskKindDefinition } from "../apiTaskKindDefinitions.js";
import { API_TASK_KIND_IDS } from "../../constants/apiTaskConstants.js";

describe("apiTaskKindDefinitions", () => {
  it("has definition for every kind", () => {
    for (const kind of API_TASK_KIND_IDS) {
      expect(getApiTaskKindDefinition(kind)?.kind).toBe(kind);
      expect(API_TASK_KIND_DEFINITIONS[kind].oldPath).toBeTruthy();
    }
  });

  it("returns undefined for unknown kind", () => {
    expect(getApiTaskKindDefinition("nope")).toBeUndefined();
  });

  it("builds resourceKey for sku-slices.pack-flip.correct", () => {
    const definition = getApiTaskKindDefinition("sku-slices.pack-flip.correct");
    expect(definition?.oldPath).toBe("POST /api/sku-slices/sku/:skuId/correct-pack-flip");
    expect(definition?.getResourceKey?.({ skuId: "507f1f77bcf86cd799439011" })).toBe(
      "sku:507f1f77bcf86cd799439011",
    );
    expect(definition?.getResourceKey?.({})).toBeUndefined();
  });

  it("builds resourceKey for sku-slices.patch-by-date", () => {
    const definition = getApiTaskKindDefinition("sku-slices.patch-by-date");
    expect(definition?.oldPath).toBe("PATCH /api/sku-slices/sku/:skuId");
    expect(definition?.getResourceKey?.({ skuId: "507f1f77bcf86cd799439011" })).toBe(
      "sku:507f1f77bcf86cd799439011",
    );
  });

  it("builds resourceKey for sku-slices.fill-holes.run", () => {
    const definition = getApiTaskKindDefinition("sku-slices.fill-holes.run");
    expect(definition?.oldPath).toBe("POST /api/sku-slices/fill-holes/run");
    expect(
      definition?.getResourceKey?.({
        dateFrom: new Date("2026-09-01T00:00:00.000Z"),
        dateTo: new Date("2026-09-30T00:00:00.000Z"),
        konkName: "Air",
      }),
    ).toBe("fill-holes:air:2026-09-01:2026-09-30");
    expect(
      definition?.getResourceKey?.({
        dateFrom: "2026-09-01",
        dateTo: "2026-09-30",
      }),
    ).toBe("fill-holes:all:2026-09-01:2026-09-30");
    expect(definition?.getResourceKey?.({})).toBeUndefined();
  });
});
