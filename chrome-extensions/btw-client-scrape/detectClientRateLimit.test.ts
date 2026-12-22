import { describe, expect, it } from "vitest";
import { isClientRateLimitedDocument, isHttpRateLimited } from "./detectClientRateLimit.js";

describe("detectClientRateLimit", () => {
  it("detects HTTP 429", () => {
    expect(isHttpRateLimited(429)).toBe(true);
    expect(isHttpRateLimited(200)).toBe(false);
  });

  it("detects rate-limit title or heading", () => {
    expect(
      isClientRateLimitedDocument({ title: "Too Many Requests", querySelector: () => null }),
    ).toBe(true);
    expect(
      isClientRateLimitedDocument({
        title: "Catalog",
        querySelector: () => ({ textContent: "Забагато запитів" }),
      }),
    ).toBe(true);
    expect(isClientRateLimitedDocument({ title: "Balun", querySelector: () => null })).toBe(false);
  });
});
