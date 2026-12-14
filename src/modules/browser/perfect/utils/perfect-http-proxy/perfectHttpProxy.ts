import type { Agent } from "node:http";

import { resolveBrowserProxyAgents } from "../../../utils/browserRequest.js";
import { getSharikHttpProxyUrl } from "../../../sharik/utils/getSharikHttpProxyUrl.js";

/**
 * Perfect stock/ajax использует тот же UA HTTP-прокси, что Sharik (`SHARIK_HTTP_PROXY_URL`).
 */
export function getPerfectHttpProxyUrl(): string | undefined {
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
