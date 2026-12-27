import { describe, expect, it } from "vitest";
import { isClientSkugrFillKonk, isClientSliceIngestKonk } from "../clientIngestKonks.js";

describe("clientIngestKonks", () => {
  it("accepts air only", () => {
    expect(isClientSliceIngestKonk("air")).toBe(true);
    expect(isClientSliceIngestKonk(" Balun ")).toBe(false);
    expect(isClientSliceIngestKonk("dojdevik")).toBe(false);
    expect(isClientSkugrFillKonk("air")).toBe(true);
    expect(isClientSkugrFillKonk("balun")).toBe(false);
  });

  it("rejects other konks", () => {
    expect(isClientSliceIngestKonk("yumi")).toBe(false);
    expect(isClientSkugrFillKonk("dojdevik")).toBe(false);
  });
});
