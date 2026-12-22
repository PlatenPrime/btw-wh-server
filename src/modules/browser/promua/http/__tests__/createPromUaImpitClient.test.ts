import { afterEach, describe, expect, it, vi } from "vitest";

const createFreshImpitClient = vi.fn();

vi.mock("../../../utils/impitGet.js", () => ({
  createFreshImpitClient: (...args: unknown[]) => createFreshImpitClient(...args),
}));

import {
  createPromUaImpitClient,
  setPromUaHttpClientFactoryForTests,
} from "../createPromUaImpitClient.js";

describe("createPromUaImpitClient", () => {
  afterEach(() => {
    setPromUaHttpClientFactoryForTests(null);
    createFreshImpitClient.mockReset();
  });

  it("uses test factory when set", async () => {
    const client = {
      get: vi.fn().mockResolvedValue({ status: 200, body: "ok", cookieHeader: "" }),
      post: vi.fn(),
    };
    setPromUaHttpClientFactoryForTests(async () => client);
    const wrapped = await createPromUaImpitClient();
    expect(wrapped).not.toBe(client);
    await expect(wrapped.get("https://balun.com.ua/p1")).resolves.toEqual({
      status: 200,
      body: "ok",
      cookieHeader: "",
    });
    expect(client.get).toHaveBeenCalledWith("https://balun.com.ua/p1");
    expect(createFreshImpitClient).not.toHaveBeenCalled();
  });

  it("throws on factory GET 429", async () => {
    const client = {
      get: vi.fn().mockResolvedValue({ status: 429, body: "slow", cookieHeader: "" }),
      post: vi.fn(),
    };
    setPromUaHttpClientFactoryForTests(async () => client);
    const wrapped = await createPromUaImpitClient();
    await expect(wrapped.get("https://balun.com.ua/p1")).rejects.toMatchObject({
      code: "PROMUA_RATE_LIMITED",
    });
  });

  it("GETs and POSTs through a fresh Impit session without proxy args", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce({
        status: 200,
        text: async () => "<html>ok</html>",
      })
      .mockResolvedValueOnce({
        status: 200,
        text: async () => `{"data":{"ok":true}}`,
      })
      .mockResolvedValueOnce({
        status: 200,
        text: async () => "not-json",
      })
      .mockResolvedValueOnce({
        status: 200,
        text: async () => "   ",
      });
    const readCookieHeader = vi.fn().mockResolvedValue("cid=1");
    createFreshImpitClient.mockResolvedValue({
      client: { fetch },
      readCookieHeader,
    });

    const client = await createPromUaImpitClient();
    await expect(client.get("https://balun.com.ua/p1")).resolves.toEqual({
      status: 200,
      body: "<html>ok</html>",
      cookieHeader: "cid=1",
    });
    await expect(
      client.post("https://balun.com.ua/bfg/graphql", { a: 1 }, { Accept: "application/json" }),
    ).resolves.toEqual({
      status: 200,
      body: { data: { ok: true } },
      cookieHeader: "cid=1",
    });
    await expect(client.post("https://balun.com.ua/bfg/graphql", { a: 1 }, {})).resolves.toEqual({
      status: 200,
      body: "not-json",
      cookieHeader: "cid=1",
    });
    await expect(client.post("https://balun.com.ua/bfg/graphql", { a: 1 }, {})).resolves.toEqual({
      status: 200,
      body: "   ",
      cookieHeader: "cid=1",
    });

    expect(createFreshImpitClient).toHaveBeenCalledWith();
    expect(fetch.mock.calls[0]?.[1]).toEqual(
      expect.objectContaining({
        headers: expect.objectContaining({
          "Accept-Language": "uk-UA,uk;q=0.9,ru;q=0.8,en-US;q=0.7,en;q=0.6",
        }),
      }),
    );
    expect(fetch.mock.calls[1]?.[1]).toEqual(
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ a: 1 }),
      }),
    );
  });
});
