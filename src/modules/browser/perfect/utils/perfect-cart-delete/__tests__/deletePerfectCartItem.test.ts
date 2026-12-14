import { describe, expect, it, vi } from "vitest";
import type { AxiosInstance } from "axios";
import { deletePerfectCartItem } from "../deletePerfectCartItem.js";
import { logBrowserError, resolveBrowserProxyAgents } from "../../../../utils/browserRequest.js";

vi.mock("../../../../utils/browserRequest.js", () => ({
  logBrowserError: vi.fn(),
  resolveBrowserProxyAgents: vi.fn(() => undefined),
}));

describe("deletePerfectCartItem", () => {
  it("POSTs delete=1 to cart", async () => {
    const post = vi.fn().mockResolvedValue({ status: 200, data: "{}", headers: {} });
    await deletePerfectCartItem({ post } as unknown as AxiosInstance, {
      token: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      idProduct: "12115",
      idProductAttribute: "3651",
      idCustomization: "0",
      cookieHeader: "PHPSESSID=abc",
      productUrl: "https://perfectparty.in.ua/x.html",
    });

    const body = new URLSearchParams(String(post.mock.calls[0]?.[1] ?? ""));
    expect(post.mock.calls[0]?.[0]).toBe("https://perfectparty.in.ua/cart");
    expect(body.get("delete")).toBe("1");
    expect(body.get("id_product")).toBe("12115");
    expect(resolveBrowserProxyAgents).toHaveBeenCalledWith(undefined);
  });

  it("applies proxy agents when proxyUrl is set", async () => {
    const httpAgent = { kind: "http" } as never;
    const httpsAgent = { kind: "https" } as never;
    vi.mocked(resolveBrowserProxyAgents).mockReturnValueOnce({ httpAgent, httpsAgent });
    const post = vi.fn().mockResolvedValue({ status: 200, data: "{}", headers: {} });

    await deletePerfectCartItem({ post } as unknown as AxiosInstance, {
      token: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      idProduct: "12115",
      idProductAttribute: null,
      idCustomization: "0",
      cookieHeader: "",
      productUrl: "https://perfectparty.in.ua/x.html",
      proxyUrl: "http://user:pass@proxy.example:50100",
    });

    expect(resolveBrowserProxyAgents).toHaveBeenCalledWith(
      "http://user:pass@proxy.example:50100",
    );
    expect(post).toHaveBeenCalledWith(
      "https://perfectparty.in.ua/cart",
      expect.any(String),
      expect.objectContaining({
        httpAgent,
        httpsAgent,
        proxy: false,
      }),
    );
  });

  it("swallows post errors after logging", async () => {
    const post = vi.fn().mockRejectedValue(new Error("network"));
    await expect(
      deletePerfectCartItem({ post } as unknown as AxiosInstance, {
        token: "aa",
        idProduct: "1",
        idProductAttribute: null,
        idCustomization: "0",
        cookieHeader: "",
        productUrl: "https://perfectparty.in.ua/x.html",
      }),
    ).resolves.toBeUndefined();
    expect(logBrowserError).toHaveBeenCalled();
  });
});
