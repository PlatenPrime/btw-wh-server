import type { PromUaHttpClient, PromUaHttpResponse } from "../http/createPromUaImpitClient.js";
import {
  runPromUaHttpRequest,
  throwIfPromUaHttpRateLimited,
} from "../promua-request-gate/promUaRequestGate.js";

async function gatedPromUaResponse(
  url: string,
  fn: () => Promise<PromUaHttpResponse>,
): Promise<PromUaHttpResponse> {
  return runPromUaHttpRequest(async () => {
    const response = await fn();
    throwIfPromUaHttpRateLimited(response.status, url);
    return response;
  });
}

/** Serial Prom HTTP + 429 typed error around any PromUaHttpClient. */
export function wrapPromUaHttpClient(client: PromUaHttpClient): PromUaHttpClient {
  return {
    get: (url) => gatedPromUaResponse(url, () => client.get(url)),
    post: (url, jsonBody, headers) =>
      gatedPromUaResponse(url, () => client.post(url, jsonBody, headers)),
  };
}
