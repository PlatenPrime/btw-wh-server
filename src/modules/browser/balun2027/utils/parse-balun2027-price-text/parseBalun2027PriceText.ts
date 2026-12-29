/**
 * Цена balun.ua из `b[is_money]`: точка/запятая, пробелы тысяч.
 */
export function parseBalun2027PriceText(raw: string | undefined): number | null {
  if (raw == null) {
    return null;
  }
  const normalized = raw.replace(/\s+/g, "").replace(",", ".").trim();
  if (!normalized) {
    return null;
  }
  const value = Number(normalized);
  if (!Number.isFinite(value) || value < 0) {
    return null;
  }
  return value;
}
