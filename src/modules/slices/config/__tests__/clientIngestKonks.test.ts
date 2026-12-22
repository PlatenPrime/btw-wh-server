import { describe, expect, it } from "vitest";
import {
  isClientSkugrFillKonk,
  isClientSliceIngestKonk,
  isPromUaClientSliceIngestKonk,
} from "../clientIngestKonks.js";

describe("clientIngestKonks", () => {
  it("accepts air and Prom company site konks", () => {
    expect(isClientSliceIngestKonk("air")).toBe(true);
    expect(isClientSliceIngestKonk(" Balun ")).toBe(true);
    expect(isClientSliceIngestKonk("dojdevik")).toBe(true);
    expect(isClientSkugrFillKonk("air")).toBe(true);
  });

  it("rejects other konks", () => {
    expect(isClientSliceIngestKonk("yumi")).toBe(false);
    expect(isPromUaClientSliceIngestKonk("air")).toBe(false);
    expect(isPromUaClientSliceIngestKonk("balun")).toBe(true);
  });
});
