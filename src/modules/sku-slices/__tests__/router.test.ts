import { describe, expect, it } from "vitest";
import router from "../router.js";

describe("sku-slices router", () => {
  it("registers expected routes", () => {
    const paths = (router.stack as Array<{ route?: { path: string } }>)
      .filter((layer) => layer.route)
      .map((layer) => layer.route!.path);

    expect(paths).toEqual([
      "/",
      "/day-status",
      "/day-invalid",
      "/client/air/pending",
      "/client/air/sku/:skuId",
      "/client/:konkName/pending",
      "/client/:konkName/sku/:skuId",
      "/pack-flips",
      "/skugr/:skugrId/run-today",
      "/post-corrections/run",
      "/fill-holes/run",
      "/band-spike/discover",
      "/stock-bands/:bandId/discover",
      "/stock-bands/:bandId/batch-correct",
      "/sku/:skuId/range",
      "/sku/:skuId/pack-flips",
      "/sku/:skuId/correct-pack-flip",
      "/sku/:skuId/correct-band-spike",
      "/sku/:skuId",
      "/sku/:skuId",
    ]);
  });
});
