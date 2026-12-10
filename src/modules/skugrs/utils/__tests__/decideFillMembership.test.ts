import { describe, expect, it } from "vitest";
import { NEWSKU_PROD_NAME } from "../../../skus/constants/newskuProdName.js";
import { decideFillMembership } from "../decideFillMembership.js";

describe("decideFillMembership", () => {
  it("skips a sku that is already in the group", () => {
    expect(
      decideFillMembership({
        skuId: "a",
        prodName: "acme",
        groupSkuIds: new Set(["a"]),
        isNewskuGroup: false,
      }),
    ).toEqual({ kind: "already-in-group" });
  });

  it("does not pull a branded sku into a newsku group", () => {
    expect(
      decideFillMembership({
        skuId: "a",
        prodName: "acme",
        groupSkuIds: new Set(),
        isNewskuGroup: true,
      }),
    ).toEqual({ kind: "skip-non-newsku" });
  });

  it("links and promotes a newsku sku into a real group", () => {
    expect(
      decideFillMembership({
        skuId: "a",
        prodName: NEWSKU_PROD_NAME,
        groupSkuIds: new Set(),
        isNewskuGroup: false,
      }),
    ).toEqual({ kind: "link", promoteFromNewsku: true });
  });

  it("links a branded sku into a real group without promotion", () => {
    expect(
      decideFillMembership({
        skuId: "a",
        prodName: "acme",
        groupSkuIds: new Set(),
        isNewskuGroup: false,
      }),
    ).toEqual({ kind: "link", promoteFromNewsku: false });
  });

  it("links a newsku sku into a newsku group without promotion", () => {
    expect(
      decideFillMembership({
        skuId: "a",
        prodName: NEWSKU_PROD_NAME,
        groupSkuIds: new Set(),
        isNewskuGroup: true,
      }),
    ).toEqual({ kind: "link", promoteFromNewsku: false });
  });
});
