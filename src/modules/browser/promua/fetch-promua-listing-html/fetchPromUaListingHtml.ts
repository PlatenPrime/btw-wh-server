import {
  createPromUaImpitClient,
  normalizePromUaOrigin,
  resetPromUaImpitClientCache,
} from "../http/createPromUaImpitClient.js";
import { isPromUaRateLimitedError } from "../promua-rate-limited-error/promUaRateLimitedError.js";
import { throwIfPromUaHttpRateLimited } from "../promua-request-gate/promUaRequestGate.js";

/**
 * Listing HTML GET for Prom company site: same origin Impit session + serial gate as stock.
 */
export async function fetchPromUaListingHtml(url: string): Promise<string> {
  const origin = normalizePromUaOrigin(url);
  try {
    const client = await createPromUaImpitClient(origin);
    const response = await client.get(url);
    throwIfPromUaHttpRateLimited(response.status, url);
    if (response.status >= 400) {
      throw new Error(`Prom.ua listing HTTP ${response.status}: ${url}`);
    }
    return String(response.body ?? "");
  } catch (error) {
    if (isPromUaRateLimitedError(error)) {
      resetPromUaImpitClientCache(origin);
    }
    throw error;
  }
}
