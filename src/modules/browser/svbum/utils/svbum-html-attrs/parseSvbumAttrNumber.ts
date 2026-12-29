/** Число из HTML-атрибута; пустое и нечисловое — `null`. */
export function parseSvbumAttrNumber(raw: string | undefined): number | null {
  if (raw === undefined || raw === "") {
    return null;
  }
  const value = parseFloat(raw);
  if (!Number.isFinite(value)) {
    return null;
  }
  return value;
}
