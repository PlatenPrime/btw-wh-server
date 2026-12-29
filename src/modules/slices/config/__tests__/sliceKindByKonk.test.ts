import { describe, expect, it } from "vitest";
import { isGroupSliceKonk, resolveSliceKind, SLICE_KIND_BY_KONK } from "../sliceKindByKonk.js";

describe("sliceKindByKonk", () => {
  it("balun2027 is group slice", () => {
    expect(SLICE_KIND_BY_KONK.balun2027).toBe("group");
    expect(resolveSliceKind("balun2027")).toBe("group");
    expect(isGroupSliceKonk(" Balun2027 ")).toBe(true);
  });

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
