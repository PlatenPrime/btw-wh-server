import { beforeEach, describe, expect, it, vi } from "vitest";
import { fetchPromUaListingHtml } from "../fetchPromUaListingHtml.js";
import { createPromUaImpitClient } from "../../http/createPromUaImpitClient.js";
import { PromUaRateLimitedError } from "../../promua-rate-limited-error/promUaRateLimitedError.js";

vi.mock("../../http/createPromUaImpitClient.js", async () => {
  const actual = await vi.importActual<typeof import("../../http/createPromUaImpitClient.js")>(
    "../../http/createPromUaImpitClient.js",
  );
  return {
    ...actual,
    createPromUaImpitClient: vi.fn(),
  };
});

describe("fetchPromUaListingHtml", () => {
  const mockGet = vi.fn();

  beforeEach(() => {
    mockGet.mockReset();
    vi.mocked(createPromUaImpitClient).mockReset();
    vi.mocked(createPromUaImpitClient).mockResolvedValue({
      get: mockGet,
      post: vi.fn(),
    });
  });

  it("returns HTML body on 200", async () => {
    mockGet.mockResolvedValue({ status: 200, body: "<html>ok</html>", cookieHeader: "" });
    await expect(fetchPromUaListingHtml("https://balun.com.ua/g1")).resolves.toBe(
      "<html>ok</html>",
    );
    expect(createPromUaImpitClient).toHaveBeenCalledWith("https://balun.com.ua");
  });

  it("treats missing body as empty string", async () => {
    mockGet.mockResolvedValue({ status: 200, body: undefined, cookieHeader: "" });
    await expect(fetchPromUaListingHtml("https://balun.com.ua/g1")).resolves.toBe("");
  });

  it("throws on HTTP 429", async () => {
    mockGet.mockResolvedValue({ status: 429, body: "nope", cookieHeader: "" });
    await expect(fetchPromUaListingHtml("https://balun.com.ua/g1")).rejects.toBeInstanceOf(
      PromUaRateLimitedError,
    );
  });

  it("throws on other HTTP errors", async () => {
    mockGet.mockResolvedValue({ status: 500, body: "err", cookieHeader: "" });
    await expect(fetchPromUaListingHtml("https://balun.com.ua/g1")).rejects.toThrow(
      "Prom.ua listing HTTP 500",
    );
  });
});
