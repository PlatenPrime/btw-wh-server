import { afterEach, describe, expect, it, vi } from "vitest";

import { resolveBrowserProxyAgents } from "../../../../utils/browserRequest.js";
import { getSharikHttpProxyUrl } from "../../../../sharik/utils/getSharikHttpProxyUrl.js";
import {
  getPerfectHttpProxyUrl,
  PERFECT_HTTP_PROXY_ENABLED,
  resolvePerfectProxyRequestAgents,
} from "../perfectHttpProxy.js";

vi.mock("../../../../sharik/utils/getSharikHttpProxyUrl.js", () => ({
  getSharikHttpProxyUrl: vi.fn(),
}));

vi.mock("../../../../utils/browserRequest.js", () => ({
  resolveBrowserProxyAgents: vi.fn(),
}));

describe("perfectHttpProxy", () => {
  afterEach(() => {
    vi.mocked(getSharikHttpProxyUrl).mockReset();
    vi.mocked(resolveBrowserProxyAgents).mockReset();
  });

  it("PERFECT_HTTP_PROXY_ENABLED is false for the temporary direct-egress experiment", () => {
    expect(PERFECT_HTTP_PROXY_ENABLED).toBe(false);
  });

  it("getPerfectHttpProxyUrl returns undefined when proxy flag is off even if Sharik proxy is set", () => {
    vi.mocked(getSharikHttpProxyUrl).mockReturnValue("http://user:pass@proxy.example:50100");
    expect(getPerfectHttpProxyUrl()).toBeUndefined();
    expect(getSharikHttpProxyUrl).not.toHaveBeenCalled();
  });

  it("resolvePerfectProxyRequestAgents returns agents + proxy:false", () => {
    const httpAgent = {} as never;
    const httpsAgent = {} as never;
    vi.mocked(resolveBrowserProxyAgents).mockReturnValue({ httpAgent, httpsAgent });

    expect(resolvePerfectProxyRequestAgents("http://proxy.example:1")).toEqual({
      httpAgent,
      httpsAgent,
      proxy: false,
    });
    expect(resolveBrowserProxyAgents).toHaveBeenCalledWith("http://proxy.example:1");
  });

  it("resolvePerfectProxyRequestAgents returns undefined without agents", () => {
    vi.mocked(resolveBrowserProxyAgents).mockReturnValue(undefined);
    expect(resolvePerfectProxyRequestAgents(undefined)).toBeUndefined();
  });
});
