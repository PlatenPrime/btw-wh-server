import { createPromUaImpitClient } from "../http/createPromUaImpitClient.js";
import { throwIfPromUaHttpRateLimited } from "../promua-request-gate/promUaRequestGate.js";

/**
 * Listing HTML GET for Prom company site: same Impit + serial gate as stock.
 */
export async function fetchPromUaListingHtml(url: string): Promise<string> {
  const client = await createPromUaImpitClient();
  const response = await client.get(url);
  throwIfPromUaHttpRateLimited(response.status, url);
  if (response.status >= 400) {
    throw new Error(`Prom.ua listing HTTP ${response.status}: ${url}`);
  }
  return String(response.body ?? "");
}
