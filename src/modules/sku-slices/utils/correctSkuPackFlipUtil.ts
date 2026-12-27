import { materializeSkuSliceSalesDateRange } from "../../sku-reporting/utils/materializeSkuSliceSalesUtil.js";
import { throwIfAborted } from "../../apitasks/kinds/apiTaskRunTypes.js";
import { upsertDayPoint } from "./skuSliceMonthStore.js";
import {
  previewSkuPackFlipUtil,
  type PreviewSkuPackFlipDay,
  type PreviewSkuPackFlipFail,
} from "./previewSkuPackFlipUtil.js";
import { throwIfInactiveCompetitor } from "../../slices/utils/inactiveCompetitorError.js";

export type CorrectSkuPackFlipInput = {
  skuId: string;
  anchorDates: string[];
};

export type CorrectSkuPackFlipPatch = {
  date: string;
  from: { stock: number; price: number };
  to: { stock: number; price: number };
};

export type CorrectSkuPackFlipOk = {
  ok: true;
  skuId: string;
  konkName: string;
  productId: string;
  confirmedAnchorDates: string[];
  patches: CorrectSkuPackFlipPatch[];
  applied: boolean;
};

export type CorrectSkuPackFlipResult = CorrectSkuPackFlipOk | PreviewSkuPackFlipFail;

export type CorrectSkuPackFlipOptions = {
  signal?: AbortSignal;
  onProgress?: (done: number, total: number, message?: string) => void;
};

function toPatch(day: PreviewSkuPackFlipDay): CorrectSkuPackFlipPatch | null {
  if (day.action !== "rescale" || !day.from || !day.to) return null;
  return { date: day.date, from: day.from, to: day.to };
}

export async function correctSkuPackFlipUtil(
  input: CorrectSkuPackFlipInput,
  options?: CorrectSkuPackFlipOptions,
): Promise<CorrectSkuPackFlipResult> {
  throwIfAborted(options?.signal);
  const preview = await previewSkuPackFlipUtil({
    skuId: input.skuId,
    anchorDates: input.anchorDates,
  });
  if (!preview.ok) return preview;
  throwIfInactiveCompetitor(preview.konkName);

  const patches = preview.days
    .map(toPatch)
    .filter((row): row is CorrectSkuPackFlipPatch => row !== null);
  if (patches.length === 0) {
    return {
      ok: true,
      skuId: preview.skuId,
      konkName: preview.konkName,
      productId: preview.productId,
      confirmedAnchorDates: preview.confirmedAnchorDates,
      patches: [],
      applied: false,
    };
  }

  let done = 0;
  for (const patch of patches) {
    throwIfAborted(options?.signal);
    await upsertDayPoint(
      preview.konkName,
      preview.productId,
      new Date(`${patch.date}T00:00:00.000Z`),
      {
        stock: patch.to.stock,
        price: patch.to.price,
      },
    );
    done += 1;
    options?.onProgress?.(done, patches.length, patch.date);
  }

  const from = new Date(`${patches[0]!.date}T00:00:00.000Z`);
  const last = new Date(`${patches[patches.length - 1]!.date}T00:00:00.000Z`);
  const to = new Date(last);
  to.setUTCDate(to.getUTCDate() + 1);
  throwIfAborted(options?.signal);
  await materializeSkuSliceSalesDateRange({
    konkName: preview.konkName,
    fromDate: from,
    toDate: to,
    productIds: [preview.productId],
    apply: true,
  });

  return {
    ok: true,
    skuId: preview.skuId,
    konkName: preview.konkName,
    productId: preview.productId,
    confirmedAnchorDates: preview.confirmedAnchorDates,
    patches,
    applied: true,
  };
}
