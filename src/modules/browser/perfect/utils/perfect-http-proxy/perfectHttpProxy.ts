import type { Agent } from "node:http";

import { resolveBrowserProxyAgents } from "../../../utils/browserRequest.js";
import { getSharikHttpProxyUrl } from "../../../sharik/utils/getSharikHttpProxyUrl.js";

/**
 * Вкл.: Perfect stock/ajax через тот же UA HTTP-прокси, что Sharik (`SHARIK_HTTP_PROXY_URL`).
 * Сейчас false — временный эксперимент: прямой egress, без proxy RTT / ETIMEDOUT.
 */
export const PERFECT_HTTP_PROXY_ENABLED = false;

/**
 * URL HTTP-прокси для Perfect stock.
 * Пока `PERFECT_HTTP_PROXY_ENABLED === false` всегда `undefined` (Sharik proxy не трогаем).
 */
export function getPerfectHttpProxyUrl(): string | undefined {
  if (!PERFECT_HTTP_PROXY_ENABLED) {
    return undefined;
  }
  return getSharikHttpProxyUrl();
}

/** Axios per-request agents для Perfect (proxy: false + HttpsProxyAgent). */
export function resolvePerfectProxyRequestAgents(proxyUrl?: string):
  | {
      httpAgent: Agent;
      httpsAgent: Agent;
      proxy: false;
    }
  | undefined {
  const agents = resolveBrowserProxyAgents(proxyUrl);
  if (!agents) return undefined;
  return {
    httpAgent: agents.httpAgent,
    httpsAgent: agents.httpsAgent,
    proxy: false,
  };
}
