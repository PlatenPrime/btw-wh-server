import { describe, expect, it } from "vitest";
import { buildPromUaGraphqlUrl } from "./promUaGraphql.js";

describe("buildPromUaGraphqlUrl", () => {
  it("builds company site graphql url", () => {
    expect(buildPromUaGraphqlUrl("https://balun.com.ua/", "AddProductToCart")).toBe(
      "https://balun.com.ua/bfg/graphql?operation_name=AddProductToCart&source=COMPANY_SITE",
    );
  });
});
