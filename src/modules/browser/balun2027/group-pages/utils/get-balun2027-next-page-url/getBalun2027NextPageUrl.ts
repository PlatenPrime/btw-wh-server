import type { CheerioAPI } from "cheerio";

function parsePageNumber(raw: string | null): number | null {
  if (raw == null || raw.trim() === "") {
    return 1;
  }
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1) {
    return null;
  }
  return value;
}

function pageFromHref(href: string, currentPageUrl: string): number | null {
  try {
    const url = new URL(href, currentPageUrl);
    return parsePageNumber(url.searchParams.get("page"));
  } catch {
    return null;
  }
}

/**
 * Пагинация balun.ua: `#uid_pager a[href]`, `?page=N`, без `rel=next`.
 * Pager обрезан (1..19, точка, 49) — следующая страница = current+1, пока current < max(page).
 */
export function getBalun2027NextPageUrl($: CheerioAPI, currentPageUrl: string): string | null {
  const pagerLinks = $("#uid_pager a[href]");
  if (pagerLinks.length === 0) {
    return null;
  }

  let currentPage: number;
  try {
    const current = parsePageNumber(new URL(currentPageUrl).searchParams.get("page"));
    if (current == null) {
      return null;
    }
    currentPage = current;
  } catch {
    return null;
  }

  let maxPage = currentPage;
  pagerLinks.each((_, el) => {
    const href = $(el).attr("href")?.trim();
    if (!href) {
      return;
    }
    const page = pageFromHref(href, currentPageUrl);
    if (page != null && page > maxPage) {
      maxPage = page;
    }
  });

  if (currentPage >= maxPage) {
    return null;
  }

  try {
    const next = new URL(currentPageUrl);
    next.searchParams.set("page", String(currentPage + 1));
    return next.toString();
  } catch {
    return null;
  }
}
