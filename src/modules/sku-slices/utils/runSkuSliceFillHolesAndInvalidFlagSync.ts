import { throwIfAborted } from "../../apitasks/kinds/apiTaskRunTypes.js";
import { runSkuInvalidFlagSync } from "../../skus/utils/runSkuInvalidFlagSync.js";
import {
  fillSkuSliceMonthsHolesUtil,
  type FillSkuSliceMonthsHolesInput,
  type FillSkuSliceMonthsHolesResult,
} from "./fillSkuSliceMonthsHolesUtil.js";

export type RunSkuSliceFillHolesAndInvalidFlagSyncInput = Omit<
  FillSkuSliceMonthsHolesInput,
  "apply"
> & {
  referenceDate?: Date;
};

export type RunSkuSliceFillHolesAndInvalidFlagSyncResult = FillSkuSliceMonthsHolesResult & {
  invalidUpdated: number;
  invalidKonkCount: number;
};

/**
 * Fill дырок months (всегда apply) и пересчёт Sku.isInvalid по текущему 7-дневному окну.
 */
export async function runSkuSliceFillHolesAndInvalidFlagSync(
  input: RunSkuSliceFillHolesAndInvalidFlagSyncInput,
): Promise<RunSkuSliceFillHolesAndInvalidFlagSyncResult> {
  throwIfAborted(input.signal);
  const fill = await fillSkuSliceMonthsHolesUtil({
    ...input,
    apply: true,
  });
  throwIfAborted(input.signal);
  const invalid = await runSkuInvalidFlagSync(input.referenceDate ?? new Date());
  return {
    ...fill,
    invalidUpdated: invalid.updated,
    invalidKonkCount: invalid.konkCount,
  };
}
