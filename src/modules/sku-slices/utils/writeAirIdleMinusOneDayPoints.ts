import { createLogger } from "../../../logging/createLogger.js";
import { isSkuSliceDataKeyFilled } from "./isSkuSliceDataKeyFilled.js";
import { loadDayPointsForProductIds, upsertDayPoint } from "./skuSliceMonthStore.js";

const IDLE_POINT = { stock: -1, price: -1 };

type SlicedSkuRow = {
  productId?: string;
};

/**
 * Idle air: без HTTP пишет `-1/-1` всем sliced SKU без валидной точки дня.
 * Уже валидную точку (client-ingest) не затирает.
 */
export async function writeAirIdleMinusOneDayPoints(args: {
  konkName: string;
  sliceDate: Date;
  withPid: SlicedSkuRow[];
}): Promise<{ invalid: number }> {
  const { konkName, sliceDate, withPid } = args;
  const log = createLogger({ module: "sku-slices", konkName });
  const productIds = withPid.map((s) => s.productId!.trim());
  const existingPoints = await loadDayPointsForProductIds(konkName, productIds, sliceDate);

  let invalid = 0;
  for (const sku of withPid) {
    const productKey = sku.productId!.trim();
    if (isSkuSliceDataKeyFilled(existingPoints[productKey])) {
      continue;
    }
    await upsertDayPoint(konkName, productKey, sliceDate, IDLE_POINT);
    invalid += 1;
  }

  log.info(
    { total: withPid.length, invalid, keptValid: withPid.length - invalid },
    "air idle sku slice wrote -1/-1",
  );
  return { invalid };
}
