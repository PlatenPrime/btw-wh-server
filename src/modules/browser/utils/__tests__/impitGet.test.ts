import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockWarn = vi.hoisted(() => vi.fn());

vi.mock("../../../../logging/createLogger.js", () => ({
  createLogger: () => ({
    warn: mockWarn,
    error: vi.fn(),
    info: vi.fn(),
    debug: vi.fn(),
  }),
}));

import {
  clearImpitClientCacheForTests,
  createFreshImpitClient,
  formatImpitFetchError,
  IMPIT_NATIVE_LOAD_ERROR_PREFIX,
  impitGet,
  resetImpitClientCache,
  setImpitFactoryForTests,
  setImpitModuleLoaderForTests,
  summarizeImpitErrorBody,
  type ImpitClientLike,
  type ImpitCookieJar,
  type ImpitFetchInit,
} from "../impitGet.js";
import { ORIGIN_BLOCKED_CODE } from "../browserOriginBlockedError.js";

function makeClient(handlers: { fetch: ImpitClientLike["fetch"] }): ImpitClientLike {
  return { fetch: handlers.fetch };
}

describe("formatImpitFetchError", () => {
  it("пробрасывает Impit GET HTTP message", () => {
    expect(formatImpitFetchError("https://x", new Error("Impit GET HTTP 403: https://x"))).toBe(
      "Impit GET HTTP 403: https://x",
    );
  });

  it("оборачивает прочие ошибки", () => {
    expect(formatImpitFetchError("https://x", new Error("boom"))).toBe(
      "Impit GET https://x failed: boom",
    );
  });
});

describe("summarizeImpitErrorBody", () => {
  it("извлекает title и ужимает snippet", () => {
    const html = `<html><head><title>  429\nBlocked  </title></head><body>${"z".repeat(500)}</body></html>`;
    const out = summarizeImpitErrorBody(html);
    expect(out.title).toBe("429 Blocked");
    expect(out.snippet.length).toBeLessThanOrEqual(300);
    expect(out.htmlLength).toBe(html.length);
  });
});

describe("impitGet", () => {
  beforeEach(() => {
    clearImpitClientCacheForTests();
    setImpitFactoryForTests(null);
    setImpitModuleLoaderForTests(null);
    mockWarn.mockClear();
  });

  afterEach(() => {
    setImpitFactoryForTests(null);
    setImpitModuleLoaderForTests(null);
    clearImpitClientCacheForTests();
  });

  it("возвращает text при 200", async () => {
    const fetch = vi.fn(async () => ({
      status: 200,
      text: async () => "<html>ok</html>",
    }));
    setImpitFactoryForTests(() => makeClient({ fetch }));

    const html = await impitGet("https://example.com/p");
    expect(html).toBe("<html>ok</html>");
    expect(fetch).toHaveBeenCalledWith("https://example.com/p", {
      timeout: 30_000,
    });
  });

  it("resetImpitClientCache создаёт новый клиент после сброса", async () => {
    const factory = vi.fn(() =>
      makeClient({
        fetch: vi.fn(async () => ({
          status: 200,
          text: async () => "a",
        })),
      }),
    );
    setImpitFactoryForTests(factory);

    await impitGet("https://a");
    resetImpitClientCache();
    await impitGet("https://b");

    expect(factory).toHaveBeenCalledTimes(2);
  });

  it("передаёт cookieJar и proxyUrl в фабрику и кэширует клиент", async () => {
    const factory = vi.fn(() =>
      makeClient({
        fetch: vi.fn(async () => ({
          status: 200,
          text: async () => "a",
        })),
      }),
    );
    setImpitFactoryForTests(factory);

    await impitGet("https://a", { proxyUrl: "http://proxy:1" });
    await impitGet("https://b", { proxyUrl: "http://proxy:1" });

    expect(factory).toHaveBeenCalledTimes(1);
    expect(factory).toHaveBeenCalledWith({
      browser: "chrome",
      timeout: 30_000,
      proxyUrl: "http://proxy:1",
      cookieJar: expect.objectContaining({
        setCookie: expect.any(Function),
        getCookieString: expect.any(Function),
      }) as ImpitCookieJar,
    });
  });

  it("передаёт headers на целевой fetch", async () => {
    const fetch = vi.fn(async () => ({
      status: 200,
      text: async () => "ok",
    }));
    setImpitFactoryForTests(() => makeClient({ fetch }));

    await impitGet("https://example.com/p", {
      headers: {
        Referer: "https://example.com/",
        "Sec-Fetch-Site": "same-origin",
      },
    });

    expect(fetch).toHaveBeenCalledWith("https://example.com/p", {
      timeout: 30_000,
      headers: {
        Referer: "https://example.com/",
        "Sec-Fetch-Site": "same-origin",
      },
    });
  });

  it("warm-up затем product — два fetch на одном клиенте", async () => {
    const fetch = vi.fn(async (url: string) => {
      if (url.endsWith("/")) {
        return { status: 200, text: async () => "home" };
      }
      return { status: 200, text: async () => "product" };
    });
    setImpitFactoryForTests(() => makeClient({ fetch }));

    const html = await impitGet("https://example.com/product/1", {
      warmUpUrl: "https://example.com/",
      headers: { Referer: "https://example.com/" },
    });

    expect(html).toBe("product");
    expect(fetch).toHaveBeenNthCalledWith(1, "https://example.com/", {
      timeout: 30_000,
    });
    expect(fetch).toHaveBeenNthCalledWith(2, "https://example.com/product/1", {
      timeout: 30_000,
      headers: { Referer: "https://example.com/" },
    });
  });

  it("кидает на HTTP ≥ 400 и логирует snippet + Retry-After", async () => {
    setImpitFactoryForTests(() =>
      makeClient({
        fetch: vi.fn(async () => ({
          status: 429,
          statusText: "Too Many Requests",
          headers: {
            get: (name: string) => (name.toLowerCase() === "retry-after" ? "5" : null),
          },
          text: async () =>
            "<html><head><title>Too Many Requests</title></head><body>rate limited by stormwall</body></html>",
        })),
      }),
    );

    await expect(impitGet("https://example.com/blocked")).rejects.toThrow(
      /Impit GET HTTP 429 Too Many Requests: https:\/\/example.com\/blocked.*title="Too Many Requests".*body=.*stormwall.*retryAfter="5"/,
    );

    expect(mockWarn).toHaveBeenCalledWith(
      expect.objectContaining({
        context: "Impit GET non-2xx",
        url: "https://example.com/blocked",
        httpStatus: 429,
        retryAfter: "5",
        title: "Too Many Requests",
      }),
      "impit http error body",
    );
  });

  it("кидает на невалидный proxy URL", async () => {
    await expect(impitGet("https://example.com", { proxyUrl: "not-a-url" })).rejects.toThrow(
      /Invalid browser HTTP proxy URL/,
    );
  });

  it("warm-up fail → warn и продолжает к target", async () => {
    const fetch = vi.fn(async (url: string) => {
      if (url.includes("warm")) {
        throw new Error("warmup down");
      }
      return { status: 200, text: async () => "ok" };
    });
    setImpitFactoryForTests(() => makeClient({ fetch }));

    const html = await impitGet("https://example.com/p", {
      warmUpUrl: "https://example.com/warm",
    });
    expect(html).toBe("ok");
    expect(mockWarn).toHaveBeenCalled();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("HTTP 520 — BrowserOriginBlockedError с retryAfterSec, без обёртки", async () => {
    setImpitFactoryForTests(() =>
      makeClient({
        fetch: vi.fn(async () => ({
          status: 520,
          statusText: "unknown",
          headers: {
            get: (name: string) => (name.toLowerCase() === "retry-after" ? "60" : null),
          },
          text: async () =>
            "<html><head><title>airballoons.com.ua | 520: Web server is returning an unknown error</title></head></html>",
        })),
      }),
    );

    await expect(impitGet("https://airballoons.com.ua/p")).rejects.toMatchObject({
      name: "BrowserOriginBlockedError",
      code: ORIGIN_BLOCKED_CODE,
      httpStatus: 520,
      retryAfterSec: 60,
    });
  });

  it("warm-up 520 → не идёт в target", async () => {
    const fetch = vi.fn(async (url: string) => {
      if (url.endsWith("/")) {
        return {
          status: 520,
          headers: {
            get: (name: string) => (name.toLowerCase() === "retry-after" ? "60" : null),
          },
          text: async (): Promise<string> =>
            "<html><head><title>520</title></head><body>cf</body></html>",
        };
      }
      return { status: 200, text: async (): Promise<string> => "product" };
    });
    setImpitFactoryForTests(() => makeClient({ fetch }));

    await expect(
      impitGet("https://example.com/product/1", {
        warmUpUrl: "https://example.com/",
      }),
    ).rejects.toMatchObject({
      code: ORIGIN_BLOCKED_CODE,
      httpStatus: 520,
    });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith("https://example.com/", {
      timeout: 30_000,
    });
  });

  it("второй warm-up того же origin пропускается после успеха", async () => {
    const fetch = vi.fn(async (url: string) => {
      if (url.endsWith("/")) {
        return { status: 200, text: async () => "home" };
      }
      return { status: 200, text: async () => "product" };
    });
    setImpitFactoryForTests(() => makeClient({ fetch }));

    await impitGet("https://example.com/p/1", {
      warmUpUrl: "https://example.com/",
    });
    await impitGet("https://example.com/p/2", {
      warmUpUrl: "https://example.com/",
    });

    const urls = fetch.mock.calls.map((c) => c[0]);
    expect(urls).toEqual([
      "https://example.com/",
      "https://example.com/p/1",
      "https://example.com/p/2",
    ]);
  });

  it("adm.tools 429 challenge → POST ___ack → retry GET 200", async () => {
    const challengeHtml = `<!DOCTYPE html>
<title>Захищена сторінка</title>
<a href="https://adm.tools">adm.tools</a>
<script>form.append('___ack', eval('6-27+26+56'));</script>`;

    let getCount = 0;
    const fetch = vi.fn(async (_url: string, init?: ImpitFetchInit) => {
      if (init?.method === "POST") {
        expect(init.body).toBeInstanceOf(FormData);
        expect((init.body as FormData).get("___ack")).toBe("61");
        return { status: 200, text: async (): Promise<string> => "acked" };
      }
      getCount += 1;
      if (getCount === 1) {
        return {
          status: 429,
          statusText: "Too Many Requests",
          text: async (): Promise<string> => challengeHtml,
        };
      }
      return {
        status: 200,
        text: async (): Promise<string> => "<html>product ok</html>",
      };
    });
    setImpitFactoryForTests(() => makeClient({ fetch }));

    const html = await impitGet("https://airballoons.com.ua/ua/product/x");
    expect(html).toBe("<html>product ok</html>");
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it("adm.tools 429 JSON __ack challenge → POST JSON → retry GET 200", async () => {
    const challengeHtml = `<!DOCTYPE html>
<title>Захищена сторінка</title>
<a href="https://adm.tools">adm.tools</a>
<script>xhr.send(JSON.stringify({__ack: eval('10-93-92+33')}));</script>`;

    let getCount = 0;
    const fetch = vi.fn(async (_url: string, init?: ImpitFetchInit) => {
      if (init?.method === "POST") {
        expect(init.body).toBe(JSON.stringify({ __ack: -142 }));
        expect(init.headers?.["Content-Type"]).toBe("application/json; charset=UTF-8");
        return { status: 200, text: async (): Promise<string> => "acked" };
      }
      getCount += 1;
      if (getCount === 1) {
        return {
          status: 429,
          statusText: "Too Many Requests",
          text: async (): Promise<string> => challengeHtml,
        };
      }
      return {
        status: 200,
        text: async (): Promise<string> => "<html>product ok</html>",
      };
    });
    setImpitFactoryForTests(() => makeClient({ fetch }));

    const html = await impitGet("https://airballoons.com.ua/ua/product/x");
    expect(html).toBe("<html>product ok</html>");
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it("adm.tools 200 challenge HTML → POST ack → retry GET product", async () => {
    const challengeHtml = `<!DOCTYPE html>
<title>Захищена сторінка</title>
<a href="https://adm.tools">adm.tools</a>
<script>xhr.send(JSON.stringify({__ack: eval('1+2')}));</script>`;

    let getCount = 0;
    const fetch = vi.fn(async (_url: string, init?: ImpitFetchInit) => {
      if (init?.method === "POST") {
        expect(init.body).toBe(JSON.stringify({ __ack: 3 }));
        return { status: 200, text: async (): Promise<string> => "acked" };
      }
      getCount += 1;
      if (getCount === 1) {
        return {
          status: 200,
          text: async (): Promise<string> => challengeHtml,
        };
      }
      return {
        status: 200,
        text: async (): Promise<string> => "<html>product ok</html>",
      };
    });
    setImpitFactoryForTests(() => makeClient({ fetch }));

    const html = await impitGet("https://airballoons.com.ua/ua/product/x");
    expect(html).toBe("<html>product ok</html>");
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it("adm.tools challenge POST fail → исходный 429 throw", async () => {
    const challengeHtml = `<!DOCTYPE html>
<title>Захищена сторінка</title>
<a href="https://adm.tools">adm.tools</a>
<script>form.append('___ack', eval('1+1'));</script>`;

    const fetch = vi.fn(async (_url: string, init?: ImpitFetchInit) => {
      if (init?.method === "POST") {
        return { status: 500, text: async (): Promise<string> => "fail" };
      }
      return {
        status: 429,
        statusText: "Too Many Requests",
        text: async (): Promise<string> => challengeHtml,
      };
    });
    setImpitFactoryForTests(() => makeClient({ fetch }));

    await expect(impitGet("https://airballoons.com.ua/ua/product/x")).rejects.toThrow(
      /Impit GET HTTP 429/,
    );
    expect(mockWarn).toHaveBeenCalledWith(
      expect.objectContaining({
        context: "adm.tools challenge solve failed",
      }),
      "adm tools challenge failed",
    );
  });

  it("не грузит native impit, если задана test factory", async () => {
    const loader = vi.fn(async () => {
      throw new Error("should not load native impit");
    });
    setImpitModuleLoaderForTests(loader);
    setImpitFactoryForTests(() =>
      makeClient({
        fetch: vi.fn(async () => ({
          status: 200,
          text: async () => "ok",
        })),
      }),
    );

    await expect(impitGet("https://example.com/p")).resolves.toBe("ok");
    expect(loader).not.toHaveBeenCalled();
  });

  it("лениво создаёт Impit через module loader и кэширует клиент", async () => {
    const Impit = vi.fn().mockImplementation(function () {
      return makeClient({
        fetch: vi.fn(async () => ({
          status: 200,
          text: async () => "native-ok",
        })),
      });
    });
    const loader = vi.fn(async () => ({ Impit }));
    setImpitModuleLoaderForTests(loader);

    await expect(impitGet("https://example.com/p")).resolves.toBe("native-ok");
    await expect(impitGet("https://example.com/p2")).resolves.toBe("native-ok");

    expect(loader).toHaveBeenCalledTimes(1);
    expect(Impit).toHaveBeenCalledTimes(1);
    expect(Impit).toHaveBeenCalledWith({
      browser: "chrome",
      timeout: 30_000,
      cookieJar: expect.objectContaining({
        setCookie: expect.any(Function),
        getCookieString: expect.any(Function),
      }),
    });
  });

  it("параллельные GET делят один native client после загрузки модуля", async () => {
    const Impit = vi.fn().mockImplementation(function () {
      return makeClient({
        fetch: vi.fn(async () => ({
          status: 200,
          text: async () => "ok",
        })),
      });
    });
    const loader = vi.fn(async () => {
      await Promise.resolve();
      return { Impit };
    });
    setImpitModuleLoaderForTests(loader);

    await Promise.all([impitGet("https://example.com/a"), impitGet("https://example.com/b")]);

    expect(loader).toHaveBeenCalledTimes(1);
    expect(Impit).toHaveBeenCalledTimes(1);
  });

  it("ошибка native bindings кидается на первом GET, не при импорте модуля", async () => {
    const blocked = new Error("An Application Control policy has blocked this file");
    setImpitModuleLoaderForTests(async () => {
      throw blocked;
    });

    await expect(impitGet("https://example.com")).rejects.toMatchObject({
      message: `${IMPIT_NATIVE_LOAD_ERROR_PREFIX}: An Application Control policy has blocked this file`,
      cause: blocked,
    });
  });

  it("после fail загрузки следующий GET повторяет loader", async () => {
    const Impit = vi.fn().mockImplementation(function () {
      return makeClient({
        fetch: vi.fn(async () => ({
          status: 200,
          text: async () => "ok",
        })),
      });
    });
    const loader = vi
      .fn()
      .mockRejectedValueOnce(new Error("blocked"))
      .mockResolvedValueOnce({ Impit });
    setImpitModuleLoaderForTests(loader);

    await expect(impitGet("https://a")).rejects.toThrow(IMPIT_NATIVE_LOAD_ERROR_PREFIX);
    await expect(impitGet("https://a")).resolves.toBe("ok");
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it("non-Error reject native loader → String(err) в сообщении", async () => {
    setImpitModuleLoaderForTests(async () => {
      throw "blocked";
    });

    await expect(impitGet("https://example.com")).rejects.toThrow(
      `${IMPIT_NATIVE_LOAD_ERROR_PREFIX}: blocked`,
    );
  });
});

describe("createFreshImpitClient", () => {
  beforeEach(() => {
    setImpitFactoryForTests(null);
    setImpitModuleLoaderForTests(null);
  });

  afterEach(() => {
    setImpitFactoryForTests(null);
    setImpitModuleLoaderForTests(null);
  });

  it("creates an uncached client and reads cookies from its jar", async () => {
    const fetch = vi.fn();
    setImpitFactoryForTests((options) => {
      void options.cookieJar.setCookie("cid=fresh; Path=/", "https://balun.com.ua/");
      expect(options.proxyUrl).toBeUndefined();
      return makeClient({ fetch });
    });

    const session = await createFreshImpitClient();
    expect(session.client.fetch).toBe(fetch);
    await expect(session.readCookieHeader("https://balun.com.ua/")).resolves.toContain("cid=fresh");
    await expect(session.readCookieHeader("https://dojdevik.com.ua/")).resolves.toBe("");
  });

  it("does not reuse the cached impitGet client or jar", async () => {
    const firstFetch = vi.fn();
    const secondFetch = vi.fn();
    const factory = vi
      .fn()
      .mockImplementationOnce(() => makeClient({ fetch: firstFetch }))
      .mockImplementationOnce(() => makeClient({ fetch: secondFetch }));
    setImpitFactoryForTests(factory);

    const first = await createFreshImpitClient();
    const second = await createFreshImpitClient();
    expect(factory).toHaveBeenCalledTimes(2);
    expect(first.client.fetch).toBe(firstFetch);
    expect(second.client.fetch).toBe(secondFetch);
  });
});
