import { beforeEach, describe, expect, it, vi } from "vitest";
import { getPartymallGroupSliceCards } from "../getPartymallGroupSliceCards.js";
import { fetchPageHtml } from "../../../../utils/fetchPageHtml.js";
import { sleep } from "../../../../utils/sleep.js";
import { getGroupSlicePageDelayMs } from "../../../../../slices/utils/competitorScrapeThrottle.js";

vi.mock("../../../../utils/fetchPageHtml.js");
vi.mock("../../../../utils/sleep.js", () => ({
  sleep: vi.fn(() => Promise.resolve()),
}));
vi.mock("../../../../../slices/utils/competitorScrapeThrottle.js", () => ({
  getGroupSlicePageDelayMs: vi.fn(() => 0),
}));

const GROUP_URL =
  "https://partymall.ua/vozdushnyje-shary/lateksnye-shary-145712766/kruglye-bez-risunka-145712629/belbal-1?ocf=F31S2V3127113339";
const PAGE2_NO_OCF =
  "https://partymall.ua/vozdushnyje-shary/lateksnye-shary-145712766/kruglye-bez-risunka-145712629/belbal-1?page=2";
const PAGE2_WITH_OCF =
  "https://partymall.ua/vozdushnyje-shary/lateksnye-shary-145712766/kruglye-bez-risunka-145712629/belbal-1?page=2&ocf=F31S2V3127113339";

function card(opts: {
  productId: string;
  href: string;
  title: string;
  imageSrc: string;
  price: string;
  stock: string;
}): string {
  return `<div class="ds-module-item product-layout" data-pid="${opts.productId}">
    <div class="ds-module-img-box"><img src="${opts.imageSrc}" alt="${opts.title}" /></div>
    <a href="${opts.href}" class="ds-module-title">${opts.title}</a>
    <div class="ds-module-price"><div class="ds-price-new">${opts.price}</div></div>
    <div class="ds-module-stock">${opts.stock}</div>
  </div>`;
}

function pageHtml(opts: {
  product: {
    productId: string;
    href: string;
    title: string;
    imageSrc: string;
    price: string;
    stock: string;
  };
  nextHref?: string;
}): string {
  const next = opts.nextHref != null ? `<link rel="next" href="${opts.nextHref}" />` : "";
  return `<!DOCTYPE html><html><head>${next}</head><body>
<div class="ds-category-products">${card(opts.product)}</div>
</body></html>`;
}

describe("getPartymallGroupSliceCards", () => {
  beforeEach(() => {
    vi.mocked(fetchPageHtml).mockReset();
    vi.mocked(sleep).mockClear();
    vi.mocked(getGroupSlicePageDelayMs).mockReset();
    vi.mocked(getGroupSlicePageDelayMs).mockReturnValue(0);
  });

  it("throws on invalid groupUrl", async () => {
    await expect(getPartymallGroupSliceCards({ groupUrl: "not-a-url" })).rejects.toThrow();
  });

  it("throws on maxPages out of range", async () => {
    await expect(
      getPartymallGroupSliceCards({ groupUrl: GROUP_URL, maxPages: 0 }),
    ).rejects.toThrow();
  });

  it("parses stock/price across pages, preserves ocf, uses groupSlicePage delay", async () => {
    const html1 = pageHtml({
      product: {
        productId: "1064",
        href: "/item-a",
        title: "First",
        imageSrc: "https://partymall.ua/img/a.webp",
        price: "171.60 грн",
        stock: "В наявності: 4",
      },
      nextHref: PAGE2_NO_OCF,
    });
    const html2 = pageHtml({
      product: {
        productId: "5014",
        href: "https://partymall.ua/item-b",
        title: "Second",
        imageSrc: "https://partymall.ua/img/b.webp",
        price: "28.20 грн",
        stock: "Немає в наявності",
      },
    });

    vi.mocked(fetchPageHtml).mockImplementation(async (url: string) => {
      if (url === GROUP_URL) return html1;
      if (url === PAGE2_WITH_OCF) return html2;
      throw new Error(`Unexpected url: ${url}`);
    });

    const result = await getPartymallGroupSliceCards({
      groupUrl: GROUP_URL,
      maxPages: 5,
    });

    expect(fetchPageHtml).toHaveBeenCalledWith(GROUP_URL, { konkName: "partymall" });
    expect(fetchPageHtml).toHaveBeenCalledWith(PAGE2_WITH_OCF, { konkName: "partymall" });
    expect(getGroupSlicePageDelayMs).toHaveBeenCalledWith("partymall");
    expect(result).toEqual([
      expect.objectContaining({ productId: "1064", stock: 4, price: 171.6 }),
      expect.objectContaining({ productId: "5014", stock: 0, price: 28.2 }),
    ]);
  });

  it("sleeps groupSlicePage delay between pages", async () => {
    vi.mocked(getGroupSlicePageDelayMs).mockReturnValue(3500);
    const html1 = pageHtml({
      product: {
        productId: "1064",
        href: "/item-a",
        title: "First",
        imageSrc: "https://partymall.ua/img/a.webp",
        price: "171.60 грн",
        stock: "В наявності: 4",
      },
      nextHref: PAGE2_NO_OCF,
    });
    const html2 = pageHtml({
      product: {
        productId: "5014",
        href: "https://partymall.ua/item-b",
        title: "Second",
        imageSrc: "https://partymall.ua/img/b.webp",
        price: "28.20 грн",
        stock: "В наявності: 1",
      },
    });
    vi.mocked(fetchPageHtml).mockImplementation(async (url: string) => {
      if (url === GROUP_URL) return html1;
      if (url === PAGE2_WITH_OCF) return html2;
      throw new Error(`Unexpected url: ${url}`);
    });

    await getPartymallGroupSliceCards({ groupUrl: GROUP_URL });
    expect(sleep).toHaveBeenCalledWith(3500);
  });

  it("stops on empty 404 page", async () => {
    const html1 = pageHtml({
      product: {
        productId: "1",
        href: "/a",
        title: "A",
        imageSrc: "https://partymall.ua/a.webp",
        price: "10 грн",
        stock: "В наявності: 1",
      },
      nextHref: PAGE2_NO_OCF,
    });
    const html404 = `<!DOCTYPE html><html><body><div class="error-404-wrapper">404</div>
      <div class="ds-module-item" data-pid="999"><a class="ds-module-title" href="/x">Sidebar</a></div>
    </body></html>`;

    vi.mocked(fetchPageHtml).mockImplementation(async (url: string) => {
      if (url === GROUP_URL) return html1;
      if (url === PAGE2_WITH_OCF) return html404;
      throw new Error(`Unexpected url: ${url}`);
    });

    const result = await getPartymallGroupSliceCards({ groupUrl: GROUP_URL });
    expect(result).toHaveLength(1);
    expect(result[0]?.productId).toBe("1");
  });
});
