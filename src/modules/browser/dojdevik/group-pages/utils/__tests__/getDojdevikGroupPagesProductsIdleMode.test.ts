import { describe, expect, it, vi } from "vitest";
import { PROMUA_SERVER_IDLE_CODE } from "../../../../promua/promuaServerIdleError.js";

vi.mock("../../../../promua/promuaIdleMode.js", () => ({ PROMUA_IDLE_MODE: true }));
vi.mock("../../../../promua/fetch-promua-listing-html/fetchPromUaListingHtml.js", () => ({
  fetchPromUaListingHtml: vi.fn(),
}));

import { getDojdevikGroupPagesProducts } from "../getDojdevikGroupPagesProducts.js";
import { fetchPromUaListingHtml } from "../../../../promua/fetch-promua-listing-html/fetchPromUaListingHtml.js";

describe("getDojdevikGroupPagesProducts — PROMUA_IDLE_MODE", () => {
  it("throws PromUaServerIdleError without network", async () => {
    await expect(
      getDojdevikGroupPagesProducts({
        groupUrl: "https://dojdevik.com.ua/ua/g1",
        maxPages: 1,
      }),
    ).rejects.toMatchObject({
      name: "PromUaServerIdleError",
      code: PROMUA_SERVER_IDLE_CODE,
    });
    expect(fetchPromUaListingHtml).not.toHaveBeenCalled();
  });
});
