import { describe, expect, it } from "vitest";
import { classifyFillListingRow } from "../classifyFillListingRow.js";

const row = {
  url: "https://yumi.market/new-slug",
  artikul: "G90-001",
};

describe("classifyFillListingRow", () => {
  it("inserts when neither url nor productId is known", () => {
    expect(classifyFillListingRow({ row })).toBe("insert");
  });

  it("links the sku that already has this url", () => {
    expect(
      classifyFillListingRow({
        row,
        urlOwner: { id: "a", url: row.url },
        pidOwner: { id: "a", url: row.url, artikul: "G90-001" },
      }),
    ).toBe("link-url-owner");
  });

  it("retargets when productId and artikul match a sku with another url", () => {
    expect(
      classifyFillListingRow({
        row,
        pidOwner: { id: "a", url: "https://yumi.market/old-slug", artikul: " G90-001 " },
      }),
    ).toBe("retarget");
  });

  it("conflicts when productId matches but artikul does not", () => {
    expect(
      classifyFillListingRow({
        row,
        pidOwner: { id: "a", url: "https://yumi.market/old-slug", artikul: "OTHER" },
      }),
    ).toBe("conflict");
    expect(
      classifyFillListingRow({
        row: { url: row.url },
        pidOwner: { id: "a", url: "https://yumi.market/old-slug", artikul: "G90-001" },
      }),
    ).toBe("conflict");
  });

  it("conflicts instead of stealing a url owned by another sku", () => {
    expect(
      classifyFillListingRow({
        row,
        urlOwner: { id: "b", url: row.url },
        pidOwner: { id: "a", url: "https://yumi.market/old-slug", artikul: "G90-001" },
      }),
    ).toBe("conflict");
  });
});
