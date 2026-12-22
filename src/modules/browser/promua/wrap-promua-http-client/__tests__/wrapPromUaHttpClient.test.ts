import { afterEach, describe, expect, it, vi } from "vitest";
import { PromUaRateLimitedError } from "../../promua-rate-limited-error/promUaRateLimitedError.js";
import { resetPromUaRequestGateForTests } from "../../promua-request-gate/promUaRequestGate.js";
import { wrapPromUaHttpClient } from "../wrapPromUaHttpClient.js";

describe("wrapPromUaHttpClient", () => {
  afterEach(() => {
    resetPromUaRequestGateForTests({ minHttpGapMs: 0, cooldownMs: 0 });
  });

  it("forwards successful GET and POST", async () => {
    const inner = {
      get: vi.fn().mockResolvedValue({ status: 200, body: "html", cookieHeader: "a=1" }),
      post: vi.fn().mockResolvedValue({ status: 200, body: { ok: true }, cookieHeader: "a=1" }),
    };
    const client = wrapPromUaHttpClient(inner);

    await expect(client.get("https://balun.com.ua/p1")).resolves.toEqual({
      status: 200,
      body: "html",
      cookieHeader: "a=1",
    });
    await expect(
      client.post("https://balun.com.ua/gql", { a: 1 }, { Accept: "json" }),
    ).resolves.toEqual({
      status: 200,
      body: { ok: true },
      cookieHeader: "a=1",
    });
  });

  it("throws PromUaRateLimitedError on GET 429", async () => {
    const inner = {
      get: vi.fn().mockResolvedValue({ status: 429, body: "slow", cookieHeader: "" }),
      post: vi.fn(),
    };
    const client = wrapPromUaHttpClient(inner);
    await expect(client.get("https://balun.com.ua/p1")).rejects.toBeInstanceOf(
      PromUaRateLimitedError,
    );
    expect(inner.post).not.toHaveBeenCalled();
  });

  it("throws PromUaRateLimitedError on POST 429", async () => {
    const inner = {
      get: vi.fn(),
      post: vi.fn().mockResolvedValue({ status: 429, body: {}, cookieHeader: "" }),
    };
    const client = wrapPromUaHttpClient(inner);
    await expect(client.post("https://balun.com.ua/gql", {}, {})).rejects.toBeInstanceOf(
      PromUaRateLimitedError,
    );
  });
});
