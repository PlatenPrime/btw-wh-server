import { describe, expect, it } from "vitest";
import { getBalun2027StockSchema } from "../getBalun2027StockSchema.js";

describe("getBalun2027StockSchema", () => {
  it("accepts a valid URL", () => {
    expect(
      getBalun2027StockSchema.safeParse({
        link: "https://balun.ua/folgovana-kulka-cyfra-0-sribna-balun-30-76-sm-1-sht-02372/",
      }).success,
    ).toBe(true);
  });

  it("rejects empty and non-URL", () => {
    expect(getBalun2027StockSchema.safeParse({ link: "" }).success).toBe(false);
    expect(getBalun2027StockSchema.safeParse({ link: "not-a-url" }).success).toBe(false);
  });
});
