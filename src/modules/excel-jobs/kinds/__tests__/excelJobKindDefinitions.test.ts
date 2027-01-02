import { describe, expect, it } from "vitest";
import { RoleType } from "../../../../constants/roles.js";
import { EXCEL_JOB_KIND_IDS } from "../../constants/excelJobConstants.js";
import { getExcelJobKindDefinition } from "../excelJobKindDefinitions.js";

describe("excelJobKindDefinitions", () => {
  it("defines every kind with ADMIN role and schema", () => {
    for (const kind of EXCEL_JOB_KIND_IDS) {
      const def = getExcelJobKindDefinition(kind);
      expect(def?.kind).toBe(kind);
      expect(def?.minRole).toBe(RoleType.ADMIN);
      expect(def?.schema).toBeDefined();
      expect(def?.oldPath.length).toBeGreaterThan(0);
    }
  });

  it("returns undefined for unknown kind", () => {
    expect(getExcelJobKindDefinition("nope")).toBeUndefined();
  });

  it("parses sku-konk-sales params", () => {
    const def = getExcelJobKindDefinition("sku-konk-sales");
    const parsed = def!.schema.safeParse({
      konk: "air",
      prod: "gemar",
      dateFrom: "2026-06-01",
      dateTo: "2026-06-02",
    });
    expect(parsed.success).toBe(true);
  });

  it("parses sku-konk-sales metrics param", () => {
    const def = getExcelJobKindDefinition("sku-konk-sales");
    const parsed = def!.schema.safeParse({
      konk: "air",
      prod: "gemar",
      dateFrom: "2026-06-01",
      dateTo: "2026-06-02",
      metrics: "revenue,sales",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data).toMatchObject({ metrics: ["sales", "revenue"] });
  });

  it("rejects invalid sku-konk-sales params", () => {
    const def = getExcelJobKindDefinition("sku-konk-sales");
    const parsed = def!.schema.safeParse({ konk: "air" });
    expect(parsed.success).toBe(false);
  });

  it("parses sku-skugr-skus-share params", () => {
    const def = getExcelJobKindDefinition("sku-skugr-skus-share");
    const parsed = def!.schema.safeParse({
      skugrId: "64b0c0c0c0c0c0c0c0c0c0c0",
      dateFrom: "2026-10-26",
      dateTo: "2026-11-03",
      sortBy: "revenue",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data).toMatchObject({ sortBy: "revenue" });
  });

  it("parses sku-skugr-sales sort params", () => {
    const def = getExcelJobKindDefinition("sku-skugr-sales");
    const parsed = def!.schema.safeParse({
      skugrId: "64b0c0c0c0c0c0c0c0c0c0c0",
      dateFrom: "2026-10-26",
      dateTo: "2026-11-03",
      sortBy: "title",
      sortOrder: "asc",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data).toMatchObject({ sortBy: "title", sortOrder: "asc" });
  });

  it("parses sku-skugr-stock sort params", () => {
    const def = getExcelJobKindDefinition("sku-skugr-stock");
    const parsed = def!.schema.safeParse({
      skugrId: "64b0c0c0c0c0c0c0c0c0c0c0",
      dateFrom: "2026-10-26",
      dateTo: "2026-11-03",
      sortBy: "stock",
      sortOrder: "desc",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data).toMatchObject({ sortBy: "stock", sortOrder: "desc" });
  });

  it("parses skugrs-export empty params", () => {
    const def = getExcelJobKindDefinition("skugrs-export");
    const parsed = def!.schema.safeParse({});
    expect(parsed.success).toBe(true);
  });

  it("parses sku-selection-sales params", () => {
    const def = getExcelJobKindDefinition("sku-selection-sales");
    const parsed = def!.schema.safeParse({
      skuIds: ["64b0c0c0c0c0c0c0c0c0c0c0"],
      dateFrom: "2026-06-01",
      dateTo: "2026-06-02",
    });
    expect(parsed.success).toBe(true);
  });
});
