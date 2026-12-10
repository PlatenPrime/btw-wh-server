import { describe, expect, it } from "vitest";
import { formatSkugrFillEventDescription } from "../formatSkugrFillEventDescription.js";

describe("formatSkugrFillEventDescription", () => {
  it("includes created, linked, and rewritten url counts", () => {
    expect(
      formatSkugrFillEventDescription({
        title: "Gemar",
        skugrId: "abc",
        created: 2,
        linkedExisting: 3,
        updatedUrl: 4,
      }),
    ).toBe(
      'Заповнено товарну групу "Gemar" (id: abc) sku з парсера: створено 2, прив\'язано 3, оновлено посилань 4 шт.',
    );
  });
});
