import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../config/loadEnv.js", () => ({}));
vi.mock("../../models/SkuSliceMonth.js", () => ({
  SkuSliceMonth: { distinct: vi.fn() },
}));
vi.mock("../../../sku-reporting/utils/materializeSkuSliceSalesUtil.js", () => ({
  materializeSkuSliceSalesDateRange: vi.fn(),
}));
vi.mock("../../../config/getMongoUri.js", () => ({
  getMongoUri: vi.fn(),
}));

import { SkuSliceMonth } from "../../models/SkuSliceMonth.js";
import { materializeSkuSliceSalesDateRange } from "../../../sku-reporting/utils/materializeSkuSliceSalesUtil.js";
import { executeBackfillSkuSliceSalesCli } from "../runBackfillSkuSliceSales.js";

describe("executeBackfillSkuSliceSalesCli", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(materializeSkuSliceSalesDateRange).mockResolvedValue({
      konkName: "air",
      daysTouched: ["2026-01-01"],
      keysUpdated: 1,
      rollupDocs: 1,
      apply: true,
    });
  });

  it("skips inactive konks even when requested explicitly", async () => {
    vi.mocked(SkuSliceMonth.distinct).mockResolvedValue(["balun"] as never);

    const result = await executeBackfillSkuSliceSalesCli([
      "--from",
      "2026-01-01",
      "--to",
      "2026-01-02",
      "--konk",
      "balun",
      "--apply",
    ]);

    expect(result.results).toEqual([]);
    expect(materializeSkuSliceSalesDateRange).not.toHaveBeenCalled();
  });

  it("materializes remaining konks", async () => {
    vi.mocked(SkuSliceMonth.distinct).mockResolvedValue(["balun", "air"] as never);

    const result = await executeBackfillSkuSliceSalesCli([
      "--from",
      "2026-01-01",
      "--to",
      "2026-01-02",
    ]);

    expect(materializeSkuSliceSalesDateRange).toHaveBeenCalledTimes(1);
    expect(materializeSkuSliceSalesDateRange).toHaveBeenCalledWith(
      expect.objectContaining({ konkName: "air" }),
    );
    expect(result.results).toHaveLength(1);
  });
});
