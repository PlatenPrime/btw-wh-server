import { isInvalidSliceStockResult } from "../../slices/utils/isInvalidSliceStockResult.js";
import { loadDayPointsForProductIds } from "./skuSliceMonthStore.js";

type SkuWithProductId = {
  productId?: string;
};

function catalogProductIds(skus: readonly SkuWithProductId[]): string[] {
  return skus.map((sku) => (sku.productId ?? "").trim()).filter(Boolean);
}

/**
 * SKU каталога, у которых ещё нет ключа дня. Listing -1 считается точкой и сюда не попадает.
 */
export async function collectSkusMissingDayPoints<T extends SkuWithProductId>(args: {
  konkName: string;
  sliceDate: Date;
  skus: readonly T[];
}): Promise<T[]> {
  const productIds = catalogProductIds(args.skus);
  const dayPoints = await loadDayPointsForProductIds(args.konkName, productIds, args.sliceDate);
  return args.skus.filter((sku) => {
    const productKey = (sku.productId ?? "").trim();
    return productKey !== "" && dayPoints[productKey] === undefined;
  });
}

/**
 * SKU без точки дня или с invalid stock/price — leftover компенсации.
 */
export async function collectSkusInvalidOrMissingDayPoints<T extends SkuWithProductId>(args: {
  konkName: string;
  sliceDate: Date;
  skus: readonly T[];
}): Promise<T[]> {
  const productIds = catalogProductIds(args.skus);
  const dayPoints = await loadDayPointsForProductIds(args.konkName, productIds, args.sliceDate);
  return args.skus.filter((sku) => {
    const productKey = (sku.productId ?? "").trim();
    if (!productKey) {
      return false;
    }
    return isInvalidSliceStockResult(dayPoints[productKey]);
  });
}
