import { beforeEach, describe, expect, it } from "vitest";
import { Sku } from "../../../../../skus/models/Sku.js";
import { Skugr } from "../../../../models/Skugr.js";
import { postPromUaClientFillPageUtil } from "../postPromUaClientFillPageUtil.js";

const GROUP_URL = "https://balun.com.ua/ua/g123-pastel";
const PAGE2_URL = `${GROUP_URL}/page_2`;

function listingHtml(opts: { productId: string; nextHref?: string; empty?: boolean }): string {
  const next = opts.nextHref != null ? `<link rel="next" href="${opts.nextHref}" />` : "";
  if (opts.empty) {
    return `<!DOCTYPE html><html><head>${next}</head><body>
      <li data-qaid="product-block"></li>
    </body></html>`;
  }
  return `<!DOCTYPE html><html><head>${next}</head><body>
<button data-qaid="buy-button" data-product-id="${opts.productId}"
  data-product-name="One"
  data-product-url="/ua/p${opts.productId}.html"
  data-product-big-picture="https://images.prom.ua/a.jpg"></button>
</body></html>`;
}

function payload(
  overrides: Partial<Parameters<typeof postPromUaClientFillPageUtil>[0]> = {},
): Parameters<typeof postPromUaClientFillPageUtil>[0] {
  return {
    konkName: "balun",
    id: "507f1f77bcf86cd799439011",
    sourceUrl: GROUP_URL,
    pageUrl: GROUP_URL,
    html: listingHtml({ productId: "111" }),
    ...overrides,
  };
}

describe("postPromUaClientFillPageUtil", () => {
  beforeEach(async () => {
    await Sku.deleteMany({});
    await Skugr.deleteMany({});
  });

  it("returns NOT_PROMUA for air", async () => {
    const result = await postPromUaClientFillPageUtil(payload({ konkName: "air" }));
    expect(result).toMatchObject({ ok: false, code: "NOT_PROMUA" });
  });

  it("returns SKUGR_NOT_FOUND", async () => {
    const result = await postPromUaClientFillPageUtil(payload());
    expect(result).toMatchObject({ ok: false, code: "SKUGR_NOT_FOUND" });
  });

  it("returns KONK_MISMATCH", async () => {
    const skugr = await Skugr.create({
      konkName: "dojdevik",
      prodName: "p",
      title: "D",
      url: GROUP_URL,
      skus: [],
    });
    const result = await postPromUaClientFillPageUtil(payload({ id: skugr._id.toString() }));
    expect(result).toMatchObject({ ok: false, code: "KONK_MISMATCH" });
  });

  it("returns URL_MISMATCH", async () => {
    const skugr = await Skugr.create({
      konkName: "balun",
      prodName: "p",
      title: "B",
      url: GROUP_URL,
      skus: [],
    });
    const result = await postPromUaClientFillPageUtil(
      payload({
        id: skugr._id.toString(),
        sourceUrl: "https://balun.com.ua/ua/other",
      }),
    );
    expect(result).toMatchObject({ ok: false, code: "URL_MISMATCH" });
  });

  it("returns PAGE_URL_MISMATCH for product url", async () => {
    const skugr = await Skugr.create({
      konkName: "balun",
      prodName: "p",
      title: "B",
      url: GROUP_URL,
      skus: [],
    });
    const result = await postPromUaClientFillPageUtil(
      payload({
        id: skugr._id.toString(),
        pageUrl: "https://balun.com.ua/ua/p111.html",
      }),
    );
    expect(result).toMatchObject({ ok: false, code: "PAGE_URL_MISMATCH" });
  });

  it("returns PARSE_FAILED when html is not a listing", async () => {
    const skugr = await Skugr.create({
      konkName: "balun",
      prodName: "p",
      title: "B",
      url: GROUP_URL,
      skus: [],
    });
    const result = await postPromUaClientFillPageUtil(
      payload({
        id: skugr._id.toString(),
        html: "<html><body>protected</body></html>",
      }),
    );
    expect(result).toMatchObject({ ok: false, code: "PARSE_FAILED" });
  });

  it("fills products and returns Prom next page url", async () => {
    const skugr = await Skugr.create({
      konkName: "balun",
      prodName: "acme",
      title: "B",
      url: GROUP_URL,
      skus: [],
    });

    const result = await postPromUaClientFillPageUtil(
      payload({
        id: skugr._id.toString(),
        html: listingHtml({ productId: "111", nextHref: PAGE2_URL }),
      }),
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.productsOnPage).toBe(1);
      expect(result.nextPageUrl).toBe(PAGE2_URL);
      expect(result.stats.created).toBe(1);
    }
    const sku = await Sku.findOne({ productId: "balun-111" }).lean();
    expect(sku?.title).toBe("One");
  });

  it("accepts page_2 listing url", async () => {
    const skugr = await Skugr.create({
      konkName: "balun",
      prodName: "acme",
      title: "B",
      url: GROUP_URL,
      skus: [],
    });

    const result = await postPromUaClientFillPageUtil(
      payload({
        id: skugr._id.toString(),
        pageUrl: PAGE2_URL,
        html: listingHtml({ productId: "222" }),
      }),
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.productsOnPage).toBe(1);
      expect(result.nextPageUrl).toBeNull();
    }
  });

  it("empty listing markup returns 0 products and null nextPageUrl", async () => {
    const skugr = await Skugr.create({
      konkName: "balun",
      prodName: "p",
      title: "B",
      url: GROUP_URL,
      skus: [],
    });

    const result = await postPromUaClientFillPageUtil(
      payload({
        id: skugr._id.toString(),
        html: listingHtml({ productId: "0", empty: true, nextHref: PAGE2_URL }),
      }),
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.productsOnPage).toBe(0);
      expect(result.nextPageUrl).toBeNull();
    }
  });
});
