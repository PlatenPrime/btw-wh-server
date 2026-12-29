import { beforeEach, describe, expect, it, vi } from "vitest";
import { getSvbumGroupSliceCards } from "../getSvbumGroupSliceCards.js";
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
  "https://sviatobum.ua/povitryani-kuli/lateksni-kulki/?ocf=F2S2V1646816252F6S2V1054752947";
const PAGE2_NO_OCF = "https://sviatobum.ua/povitryani-kuli/lateksni-kulki/?page=2";
const PAGE2_WITH_OCF =
  "https://sviatobum.ua/povitryani-kuli/lateksni-kulki/?page=2&ocf=F2S2V1646816252F6S2V1054752947";

function card(opts: {
  productId: string;
  href: string;
  title: string;
  imageSrc: string;
  qty: string;
  price: string;
}): string {
  return `<li class="product-layout product-grid">
  <div class="product-thumb">
    <div class="image"><img src="${opts.imageSrc}" alt="${opts.title}" /></div>
    <div class="product-title"><a href="${opts.href}">${opts.title}</a></div>
    <div class="price"><span class="price-new"><span data-price="${opts.price}">${opts.price}</span></span></div>
    <button class="btn btn-red" type="button" data-p_id="${opts.productId}">Купити</button>
    <input type="hidden" data-product-quantity="${opts.qty}" />
  </div>
</li>`;
}

function pageHtml(opts: {
  product: {
    productId: string;
    href: string;
    title: string;
    imageSrc: string;
    qty: string;
    price: string;
  };
  nextHref?: string;
}): string {
  const next = opts.nextHref != null ? `<link rel="next" href="${opts.nextHref}" />` : "";
  return `<!DOCTYPE html><html><head>${next}</head><body>
<ul class="row">${card(opts.product)}</ul>
</body></html>`;
}

describe("getSvbumGroupSliceCards", () => {
  beforeEach(() => {
    vi.mocked(fetchPageHtml).mockReset();
    vi.mocked(sleep).mockClear();
    vi.mocked(getGroupSlicePageDelayMs).mockReset();
    vi.mocked(getGroupSlicePageDelayMs).mockReturnValue(0);
  });

  it("throws on invalid groupUrl", async () => {
    await expect(getSvbumGroupSliceCards({ groupUrl: "not-a-url" })).rejects.toThrow();
  });

  it("throws on maxPages out of range", async () => {
    await expect(getSvbumGroupSliceCards({ groupUrl: GROUP_URL, maxPages: 0 })).rejects.toThrow();
  });

  it("parses stock/price across pages, preserves ocf, uses groupSlicePage delay", async () => {
    const html1 = pageHtml({
      product: {
        productId: "10314",
        href: "/povitryani-kuli/item-a",
        title: "First",
        imageSrc: "https://sviatobum.ua/img/a.webp",
        qty: "4",
        price: "11.3000",
      },
      nextHref: PAGE2_NO_OCF,
    });
    const html2 = pageHtml({
      product: {
        productId: "5014",
        href: "https://sviatobum.ua/povitryani-kuli/item-b",
        title: "Second",
        imageSrc: "https://sviatobum.ua/img/b.webp",
        qty: "0",
        price: "28.2000",
      },
    });

    vi.mocked(fetchPageHtml).mockImplementation(async (url: string) => {
      if (url === GROUP_URL) return html1;
      if (url === PAGE2_WITH_OCF) return html2;
      throw new Error(`Unexpected url: ${url}`);
    });

    const result = await getSvbumGroupSliceCards({
      groupUrl: GROUP_URL,
      maxPages: 5,
    });

    expect(fetchPageHtml).toHaveBeenCalledWith(GROUP_URL, { konkName: "svbum" });
    expect(fetchPageHtml).toHaveBeenCalledWith(PAGE2_WITH_OCF, { konkName: "svbum" });
    expect(getGroupSlicePageDelayMs).toHaveBeenCalledWith("svbum");
    expect(result).toEqual([
      expect.objectContaining({ productId: "10314", stock: 4, price: 11.3 }),
      expect.objectContaining({ productId: "5014", stock: 0, price: 28.2 }),
    ]);
  });

  it("sleeps groupSlicePage delay between pages", async () => {
    vi.mocked(getGroupSlicePageDelayMs).mockReturnValue(3500);
    const html1 = pageHtml({
      product: {
        productId: "10314",
        href: "/item-a",
        title: "First",
        imageSrc: "https://sviatobum.ua/img/a.webp",
        qty: "4",
        price: "11.3000",
      },
      nextHref: PAGE2_NO_OCF,
    });
    const html2 = pageHtml({
      product: {
        productId: "5014",
        href: "https://sviatobum.ua/item-b",
        title: "Second",
        imageSrc: "https://sviatobum.ua/img/b.webp",
        qty: "1",
        price: "10.0000",
      },
    });
    vi.mocked(fetchPageHtml).mockImplementation(async (url: string) => {
      if (url === GROUP_URL) return html1;
      if (url === PAGE2_WITH_OCF) return html2;
      throw new Error(`Unexpected url: ${url}`);
    });

    await getSvbumGroupSliceCards({ groupUrl: GROUP_URL });
    expect(sleep).toHaveBeenCalledWith(3500);
  });

  it("stops on empty listing page", async () => {
    vi.mocked(fetchPageHtml).mockResolvedValue(
      `<!DOCTYPE html><html><head><link rel="next" href="${PAGE2_NO_OCF}" /></head><body><ul class="row"></ul></body></html>`,
    );

    const result = await getSvbumGroupSliceCards({ groupUrl: GROUP_URL });
    expect(result).toEqual([]);
    expect(fetchPageHtml).toHaveBeenCalledTimes(1);
  });
});
