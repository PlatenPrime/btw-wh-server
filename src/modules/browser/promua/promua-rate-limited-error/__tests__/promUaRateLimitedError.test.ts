import { describe, expect, it } from "vitest";
import {
  isPromUaRateLimitedError,
  PROMUA_RATE_LIMITED_CODE,
  PromUaRateLimitedError,
} from "../promUaRateLimitedError.js";

describe("PromUaRateLimitedError", () => {
  it("sets code, status and optional url", () => {
    const err = new PromUaRateLimitedError("limited", { url: "https://balun.com.ua/p1" });
    expect(err.code).toBe(PROMUA_RATE_LIMITED_CODE);
    expect(err.httpStatus).toBe(429);
    expect(err.url).toBe("https://balun.com.ua/p1");
    expect(err.name).toBe("PromUaRateLimitedError");
  });

  it("keeps cause when provided", () => {
    const cause = new Error("inner");
    const err = new PromUaRateLimitedError("limited", { cause });
    expect(err.cause).toBe(cause);
    expect(err.url).toBeUndefined();
  });

  it("detects instance and duck-typed code", () => {
    expect(isPromUaRateLimitedError(new PromUaRateLimitedError())).toBe(true);
    expect(isPromUaRateLimitedError({ code: PROMUA_RATE_LIMITED_CODE })).toBe(true);
    expect(isPromUaRateLimitedError(new Error("nope"))).toBe(false);
    expect(isPromUaRateLimitedError(null)).toBe(false);
  });
});
