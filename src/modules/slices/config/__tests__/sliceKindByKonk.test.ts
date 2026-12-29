import { describe, expect, it } from "vitest";
import { isGroupSliceKonk, resolveSliceKind, SLICE_KIND_BY_KONK } from "../sliceKindByKonk.js";

describe("sliceKindByKonk", () => {
  it("partymall is group slice", () => {
    expect(SLICE_KIND_BY_KONK.partymall).toBe("group");
    expect(resolveSliceKind("partymall")).toBe("group");
    expect(isGroupSliceKonk(" PartyMall ")).toBe(true);
  });

  it("svbum is group slice", () => {
    expect(SLICE_KIND_BY_KONK.svbum).toBe("group");
    expect(resolveSliceKind("svbum")).toBe("group");
    expect(isGroupSliceKonk(" SvBum ")).toBe(true);
  });

  it("unknown and sku konks default to sku", () => {
    expect(resolveSliceKind("perfect")).toBe("sku");
    expect(resolveSliceKind("air")).toBe("sku");
    expect(isGroupSliceKonk("perfect")).toBe(false);
  });
});
