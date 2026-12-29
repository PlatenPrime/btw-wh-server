import { resolveHrefAgainstBase } from "../../../utils/resolve-href-against-base/resolveHrefAgainstBase.js";

const BALUN2027_ORIGIN = "https://balun.ua";

/**
 * `img[data-src]` на листинге часто filename; после JS бывает полный URL.
 * Placeholder `data:` src не берём.
 */
export function resolveBalun2027ImageUrl(
  src: string | undefined,
  dataSrc: string | undefined,
  pageUrl: string,
): string | null {
  const data = dataSrc?.trim() ?? "";
  const rawSrc = src?.trim() ?? "";
  const raw = data || (rawSrc && !rawSrc.startsWith("data:") ? rawSrc : "");
  if (!raw) {
    return null;
  }
  if (raw.startsWith("http://") || raw.startsWith("https://")) {
    return raw;
  }
  if (raw.startsWith("//")) {
    return `https:${raw}`;
  }
  if (raw.startsWith("/")) {
    return resolveHrefAgainstBase(raw, pageUrl) ?? `${BALUN2027_ORIGIN}${raw}`;
  }
  return `${BALUN2027_ORIGIN}/media/${raw.replace(/^\.\//, "")}`;
}
