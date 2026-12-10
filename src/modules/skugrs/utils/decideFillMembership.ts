import { NEWSKU_PROD_NAME } from "../../skus/constants/newskuProdName.js";

export type FillMembershipDecision =
  | { kind: "already-in-group" }
  | { kind: "skip-non-newsku" }
  | { kind: "link"; promoteFromNewsku: boolean };

/**
 * Нужно ли добавить уже существующий Sku в группу.
 * Смена URL этим решением не управляется.
 */
export function decideFillMembership(input: {
  skuId: string;
  prodName: string;
  groupSkuIds: ReadonlySet<string>;
  isNewskuGroup: boolean;
}): FillMembershipDecision {
  if (input.groupSkuIds.has(input.skuId)) {
    return { kind: "already-in-group" };
  }
  if (input.isNewskuGroup && input.prodName !== NEWSKU_PROD_NAME) {
    return { kind: "skip-non-newsku" };
  }
  return {
    kind: "link",
    promoteFromNewsku: !input.isNewskuGroup && input.prodName === NEWSKU_PROD_NAME,
  };
}
