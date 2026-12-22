import { describe, expect, it } from "vitest";
import { isPromUaHtmlOutOfStock } from "../isPromUaHtmlOutOfStock.js";

describe("isPromUaHtmlOutOfStock", () => {
  it("detects Ukrainian and Russian OOS presence", () => {
    expect(isPromUaHtmlOutOfStock(`<li data-qaid="presence_data">Немає в наявності</li>`)).toBe(
      true,
    );
    expect(isPromUaHtmlOutOfStock(`<li data-qaid="presence_data">Нет в наличии</li>`)).toBe(true);
  });

  it("returns false for available, empty, or missing presence", () => {
    expect(isPromUaHtmlOutOfStock(`<li data-qaid="presence_data">Готово до відправки</li>`)).toBe(
      false,
    );
    expect(isPromUaHtmlOutOfStock(`<li data-qaid="presence_data">   </li>`)).toBe(false);
    expect(isPromUaHtmlOutOfStock("<div></div>")).toBe(false);
    expect(isPromUaHtmlOutOfStock("")).toBe(false);
    expect(isPromUaHtmlOutOfStock(null as unknown as string)).toBe(false);
  });
});
