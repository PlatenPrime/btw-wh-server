import { describe, expect, it } from "vitest";
import { isPromUaCompanySiteKonk, PROMUA_COMPANY_SITE_KONKS } from "../promUaCompanySiteKonks.js";

describe("isPromUaCompanySiteKonk", () => {
  it("lists balun and dojdevik", () => {
    expect([...PROMUA_COMPANY_SITE_KONKS]).toEqual(["balun", "dojdevik"]);
  });

  it("matches case-insensitively", () => {
    expect(isPromUaCompanySiteKonk("Balun")).toBe(true);
    expect(isPromUaCompanySiteKonk(" DOJDEVIK ")).toBe(true);
  });

  it("rejects other konks", () => {
    expect(isPromUaCompanySiteKonk("air")).toBe(false);
    expect(isPromUaCompanySiteKonk("")).toBe(false);
  });
});
