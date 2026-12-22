import { describe, expect, it, vi } from "vitest";
import type { PromUaHttpClient } from "../../http/createPromUaImpitClient.js";
import { buildPromUaGraphqlUrl, postPromUaGraphql } from "../postPromUaGraphql.js";

const ORIGIN = "https://balun.com.ua";

describe("buildPromUaGraphqlUrl", () => {
  it("builds company-site GraphQL URL with operation name", () => {
    expect(buildPromUaGraphqlUrl(ORIGIN, "AddProductToCart")).toBe(
      `${ORIGIN}/bfg/graphql?operation_name=AddProductToCart&source=COMPANY_SITE`,
    );
  });

  it("strips trailing slash from origin", () => {
    expect(buildPromUaGraphqlUrl(`${ORIGIN}/`, "AddProductToCart")).toBe(
      `${ORIGIN}/bfg/graphql?operation_name=AddProductToCart&source=COMPANY_SITE`,
    );
  });
});

describe("postPromUaGraphql", () => {
  it("posts JSON, sends csrf/cookie, keeps jar cookies", async () => {
    const post = vi.fn().mockResolvedValue({
      status: 200,
      body: { data: { ok: true } },
      cookieHeader: "csrf_token_company_site=abc; cid=1; shopping-cart=new",
    });
    const client = { get: vi.fn(), post } as unknown as PromUaHttpClient;

    const result = await postPromUaGraphql(client, {
      origin: ORIGIN,
      operationName: "AddProductToCart",
      query: "mutation X { x }",
      variables: { payload: { productId: "1" } },
      productUrl: "https://balun.com.ua/ua/p1-x.html",
      cookieHeader: "csrf_token_company_site=abc; cid=1",
      csrfToken: "csrf-from-page",
    });

    expect(result.status).toBe(200);
    expect(result.body).toEqual({ data: { ok: true } });
    expect(result.cookieHeader).toContain("shopping-cart=new");
    expect(result.cookieHeader).toContain("csrf_token_company_site=abc");
    expect(post).toHaveBeenCalledWith(
      `${ORIGIN}/bfg/graphql?operation_name=AddProductToCart&source=COMPANY_SITE`,
      {
        operationName: "AddProductToCart",
        variables: { payload: { productId: "1" } },
        query: "mutation X { x }",
      },
      expect.objectContaining({
        Cookie: "csrf_token_company_site=abc; cid=1",
        "x-csrftoken": "csrf-from-page",
        Referer: "https://balun.com.ua/ua/p1-x.html",
        Origin: ORIGIN,
        "X-Language": "uk",
        "X-Requested-With": "XMLHttpRequest",
      }),
    );
  });

  it("omits csrf and cookie headers when empty", async () => {
    const post = vi.fn().mockResolvedValue({
      status: 0,
      body: "",
      cookieHeader: "",
    });
    const client = { get: vi.fn(), post } as unknown as PromUaHttpClient;

    const result = await postPromUaGraphql(client, {
      origin: "https://dojdevik.com.ua",
      operationName: "CartChangeProductQuantity",
      query: "mutation Y { y }",
      variables: {},
      productUrl: "https://dojdevik.com.ua/p1.html",
      cookieHeader: "",
    });

    expect(result.status).toBe(0);
    expect(result.cookieHeader).toBe("");
    const headers = post.mock.calls[0]?.[2] as Record<string, string>;
    expect(headers.Cookie).toBeUndefined();
    expect(headers["x-csrftoken"]).toBeUndefined();
    expect(headers.Origin).toBe("https://dojdevik.com.ua");
  });

  it("keeps previous cookie header when jar returns empty", async () => {
    const post = vi.fn().mockResolvedValue({
      status: 200,
      body: {},
      cookieHeader: "   ",
    });
    const client = { get: vi.fn(), post } as unknown as PromUaHttpClient;

    const result = await postPromUaGraphql(client, {
      origin: ORIGIN,
      operationName: "AddProductToCart",
      query: "mutation X { x }",
      variables: {},
      productUrl: "https://balun.com.ua/ua/p1-x.html",
      cookieHeader: "cid=1",
    });

    expect(result.cookieHeader).toBe("cid=1");
  });
});
