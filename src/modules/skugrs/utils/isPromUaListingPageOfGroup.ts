function normalizePathname(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith("/")) {
    return pathname.slice(0, -1);
  }
  return pathname;
}

/**
 * pageUrl — та же Prom-группа: origin совпадает, pathname равен группе
 * или `groupPath/page_<n>`, query группы присутствует на странице.
 */
export function isPromUaListingPageOfGroup(pageUrl: string, groupUrl: string): boolean {
  try {
    const page = new URL(pageUrl.trim());
    const group = new URL(groupUrl.trim());
    if (page.origin !== group.origin) {
      return false;
    }

    const pagePath = normalizePathname(page.pathname);
    const groupPath = normalizePathname(group.pathname);
    if (pagePath !== groupPath) {
      const prefix = `${groupPath}/page_`;
      if (!pagePath.startsWith(prefix) || !/^\d+$/.test(pagePath.slice(prefix.length))) {
        return false;
      }
    }

    for (const [key, value] of group.searchParams) {
      if (page.searchParams.get(key) !== value) {
        return false;
      }
    }

    return true;
  } catch {
    return false;
  }
}
