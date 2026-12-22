import { BROWSER_REQUEST_TIMEOUT_MS } from "../../utils/browserRequest.js";
import { createFreshImpitClient } from "../../utils/impitGet.js";
import { isPromUaRateLimitedError } from "../promua-rate-limited-error/promUaRateLimitedError.js";
import { wrapPromUaHttpClient } from "../wrap-promua-http-client/wrapPromUaHttpClient.js";

export type PromUaHttpResponse = {
  status: number;
  body: unknown;
  cookieHeader: string;
};

export type PromUaHttpClient = {
  get: (url: string) => Promise<PromUaHttpResponse>;
  post: (
    url: string,
    jsonBody: unknown,
    headers: Record<string, string>,
  ) => Promise<PromUaHttpResponse>;
};

export type PromUaHttpClientFactory = () => Promise<PromUaHttpClient>;

let testFactory: PromUaHttpClientFactory | null = null;
const clientCache = new Map<string, Promise<PromUaHttpClient>>();

/** Подмена HTTP-клиента Prom.ua в тестах. `null` — вернуть Impit. */
export function setPromUaHttpClientFactoryForTests(factory: PromUaHttpClientFactory | null): void {
  testFactory = factory;
  clientCache.clear();
}

/** Сброс кэша Impit-сессий Prom. Без origin — все витрины. */
export function resetPromUaImpitClientCache(origin?: string): void {
  if (origin === undefined) {
    clientCache.clear();
    return;
  }
  clientCache.delete(normalizePromUaOrigin(origin));
}

export function normalizePromUaOrigin(origin: string): string {
  try {
    return new URL(origin).origin;
  } catch {
    return origin.replace(/\/$/, "");
  }
}

function parseMaybeJson(raw: string): unknown {
  const trimmed = raw.trim();
  if (!trimmed) {
    return raw;
  }
  try {
    return JSON.parse(trimmed) as unknown;
  } catch {
    return raw;
  }
}

async function createNativePromUaImpitClient(): Promise<PromUaHttpClient> {
  const session = await createFreshImpitClient();

  return {
    get: async (url) => {
      const response = await session.client.fetch(url, {
        timeout: BROWSER_REQUEST_TIMEOUT_MS,
        headers: {
          "Accept-Language": "uk-UA,uk;q=0.9,ru;q=0.8,en-US;q=0.7,en;q=0.6",
        },
      });
      return {
        status: response.status,
        body: await response.text(),
        cookieHeader: await session.readCookieHeader(url),
      };
    },
    post: async (url, jsonBody, headers) => {
      const response = await session.client.fetch(url, {
        timeout: BROWSER_REQUEST_TIMEOUT_MS,
        method: "POST",
        headers,
        body: JSON.stringify(jsonBody),
      });
      const raw = await response.text();
      return {
        status: response.status,
        body: parseMaybeJson(raw),
        cookieHeader: await session.readCookieHeader(url),
      };
    },
  };
}

function wrapAndDropOnRateLimit(origin: string, client: PromUaHttpClient): PromUaHttpClient {
  const wrapped = wrapPromUaHttpClient(client);
  const dropIfRateLimited = (error: unknown): never => {
    if (isPromUaRateLimitedError(error)) {
      resetPromUaImpitClientCache(origin);
    }
    throw error;
  };

  return {
    get: async (url) => {
      try {
        return await wrapped.get(url);
      } catch (error) {
        return dropIfRateLimited(error);
      }
    },
    post: async (url, jsonBody, headers) => {
      try {
        return await wrapped.post(url, jsonBody, headers);
      } catch (error) {
        return dropIfRateLimited(error);
      }
    },
  };
}

async function createAndWrapPromUaClient(origin: string): Promise<PromUaHttpClient> {
  const client = testFactory ? await testFactory() : await createNativePromUaImpitClient();
  return wrapAndDropOnRateLimit(origin, client);
}

/**
 * Impit-клиент Prom company site: Chrome TLS, свой cookie jar, без HTTP-proxy.
 * Сессия кэшируется по origin, чтобы карточки одной витрины не плодили новые jar.
 * `SHARIK_HTTP_PROXY_URL` сюда не передаётся.
 */
export async function createPromUaImpitClient(origin: string): Promise<PromUaHttpClient> {
  const key = normalizePromUaOrigin(origin);
  const cached = clientCache.get(key);
  if (cached) {
    return cached;
  }

  const pending = createAndWrapPromUaClient(key);
  clientCache.set(key, pending);
  try {
    return await pending;
  } catch (error) {
    clientCache.delete(key);
    throw error;
  }
}
