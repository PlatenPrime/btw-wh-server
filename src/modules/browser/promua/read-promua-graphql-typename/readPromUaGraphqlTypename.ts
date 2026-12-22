/**
 * `__typename` из `cartAddProduct` / `cartChangeProductQuantity`.
 */
export function readPromUaGraphqlTypename(body: unknown): string | undefined {
  if (!body || typeof body !== "object") {
    return undefined;
  }
  const data = (body as { data?: unknown }).data;
  if (!data || typeof data !== "object") {
    return undefined;
  }
  const record = data as Record<string, unknown>;
  const payload = record.cartAddProduct ?? record.cartChangeProductQuantity;
  if (!payload || typeof payload !== "object") {
    return undefined;
  }
  const typename = (payload as { __typename?: unknown }).__typename;
  return typeof typename === "string" ? typename : undefined;
}
