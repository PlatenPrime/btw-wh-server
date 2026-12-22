import { afterEach, describe, expect, it, vi } from "vitest";

const createFreshImpitClient = vi.fn();

vi.mock("../../../utils/impitGet.js", () => ({
  createFreshImpitClient: (...args: unknown[]) => createFreshImpitClient(...args),
}));

import {
  createPromUaImpitClient,
  normalizePromUaOrigin,
  resetPromUaImpitClientCache,
  setPromUaHttpClientFactoryForTests,
} from "../createPromUaImpitClient.js";

const BALUN = "https://balun.com.ua";
const DOJDEVIK = "https://dojdevik.com.ua";

describe("normalizePromUaOrigin", () => {
  it("keeps URL origin and drops path", () => {
    expect(normalizePromUaOrigin("https://balun.com.ua/ua/p1.html")).toBe(BALUN);
  });

  it("strips trailing slash when URL parse fails", () => {
    expect(normalizePromUaOrigin("not-a-url/")).toBe("not-a-url");
  });
});

describe("createPromUaImpitClient", () => {
  afterEach(() => {
    setPromUaHttpClientFactoryForTests(null);
    resetPromUaImpitClientCache();
    createFreshImpitClient.mockReset();
  });

  it("uses test factory when set", async () => {
    const client = {
      get: vi.fn().mockResolvedValue({ status: 200, body: "ok", cookieHeader: "" }),
      post: vi.fn(),
    };
    setPromUaHttpClientFactoryForTests(async () => client);
    const wrapped = await createPromUaImpitClient(BALUN);
    expect(wrapped).not.toBe(client);
    await expect(wrapped.get("https://balun.com.ua/p1")).resolves.toEqual({
      status: 200,
      body: "ok",
      cookieHeader: "",
    });
    expect(client.get).toHaveBeenCalledWith("https://balun.com.ua/p1");
    expect(createFreshImpitClient).not.toHaveBeenCalled();
  });

  it("reuses the same origin session and isolates different origins", async () => {
    const factory = vi.fn(async () => ({
      get: vi.fn().mockResolvedValue({ status: 200, body: "ok", cookieHeader: "" }),
      post: vi.fn(),
    }));
    setPromUaHttpClientFactoryForTests(factory);

    const balunA = await createPromUaImpitClient(BALUN);
    const balunB = await createPromUaImpitClient(`${BALUN}/ua/p1`);
    const dojdevik = await createPromUaImpitClient(DOJDEVIK);

    expect(balunA).toBe(balunB);
    expect(balunA).not.toBe(dojdevik);
    expect(factory).toHaveBeenCalledTimes(2);
  });

  it("throws on factory GET 429 and drops that origin session", async () => {
    const first = {
      get: vi.fn().mockResolvedValue({ status: 429, body: "slow", cookieHeader: "" }),
      post: vi.fn(),
    };
    const second = {
      get: vi.fn().mockResolvedValue({ status: 200, body: "ok", cookieHeader: "" }),
      post: vi.fn(),
    };
    const factory = vi.fn().mockResolvedValueOnce(first).mockResolvedValueOnce(second);
    setPromUaHttpClientFactoryForTests(factory);

    const wrapped = await createPromUaImpitClient(BALUN);
    await expect(wrapped.get("https://balun.com.ua/p1")).rejects.toMatchObject({
      code: "PROMUA_RATE_LIMITED",
    });

    const next = await createPromUaImpitClient(BALUN);
    await expect(next.get("https://balun.com.ua/p2")).resolves.toMatchObject({ status: 200 });
    expect(factory).toHaveBeenCalledTimes(2);
  });

  it("drops origin session after POST 429", async () => {
    const first = {
      get: vi.fn(),
      post: vi.fn().mockResolvedValue({ status: 429, body: {}, cookieHeader: "" }),
    };
    const second = {
      get: vi.fn(),
      post: vi.fn().mockResolvedValue({ status: 200, body: { ok: true }, cookieHeader: "" }),
    };
    const factory = vi.fn().mockResolvedValueOnce(first).mockResolvedValueOnce(second);
    setPromUaHttpClientFactoryForTests(factory);

    const wrapped = await createPromUaImpitClient(BALUN);
    await expect(wrapped.post("https://balun.com.ua/gql", {}, {})).rejects.toMatchObject({
      code: "PROMUA_RATE_LIMITED",
    });
    const next = await createPromUaImpitClient(BALUN);
    await expect(next.post("https://balun.com.ua/gql", {}, {})).resolves.toMatchObject({
      status: 200,
    });
    expect(factory).toHaveBeenCalledTimes(2);
  });

  it("does not cache a factory that fails to create", async () => {
    const factory = vi
      .fn()
      .mockRejectedValueOnce(new Error("impit down"))
      .mockResolvedValueOnce({
        get: vi.fn().mockResolvedValue({ status: 200, body: "ok", cookieHeader: "" }),
        post: vi.fn(),
      });
    setPromUaHttpClientFactoryForTests(factory);

    await expect(createPromUaImpitClient(BALUN)).rejects.toThrow("impit down");
    const wrapped = await createPromUaImpitClient(BALUN);
    await expect(wrapped.get("https://balun.com.ua/p1")).resolves.toMatchObject({ status: 200 });
    expect(factory).toHaveBeenCalledTimes(2);
  });

  it("GETs and POSTs through a reused Impit session without proxy args", async () => {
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
      })
      .mockResolvedValueOnce({
        status: 200,
        text: async () => "<html>again</html>",
      });
    const readCookieHeader = vi.fn().mockResolvedValue("cid=1");
    createFreshImpitClient.mockResolvedValue({
      client: { fetch },
      readCookieHeader,
    });

    const client = await createPromUaImpitClient(BALUN);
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

    const reused = await createPromUaImpitClient(BALUN);
    await expect(reused.get("https://balun.com.ua/p2")).resolves.toEqual({
      status: 200,
      body: "<html>again</html>",
      cookieHeader: "cid=1",
    });

    expect(createFreshImpitClient).toHaveBeenCalledTimes(1);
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
