import { BROWSER_REQUEST_TIMEOUT_MS } from "../../utils/browserRequest.js";
import { createFreshImpitClient } from "../../utils/impitGet.js";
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

/** Подмена HTTP-клиента Prom.ua в тестах. `null` — вернуть Impit. */
export function setPromUaHttpClientFactoryForTests(factory: PromUaHttpClientFactory | null): void {
  testFactory = factory;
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

/**
 * Эфемерный Impit-клиент для Prom company site: Chrome TLS, свой cookie jar, без HTTP-proxy.
 * `SHARIK_HTTP_PROXY_URL` сюда не передаётся.
 */
export async function createPromUaImpitClient(): Promise<PromUaHttpClient> {
  const client = testFactory ? await testFactory() : await createNativePromUaImpitClient();
  return wrapPromUaHttpClient(client);
}
