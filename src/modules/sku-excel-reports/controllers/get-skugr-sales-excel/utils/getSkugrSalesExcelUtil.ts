import type { ExcelUtilProgressOptions } from "../../../../../lib/excel/excelBuildProgress.js";
import { Konk } from "../../../../konks/models/Konk.js";
import { Prod } from "../../../../prods/models/Prod.js";
import { toSliceDate } from "../../../../../utils/sliceDate.js";
import { sliceDateMinusDays } from "../../../../sku-reporting/utils/coalesceSkuSliceItemsForReporting.js";
import {
  formatDateHeader,
  safeFilePart,
} from "../../../../sku-reporting/utils/buildSkuSliceExcel.js";
import {
  getSliceItem,
  loadSkugrWithOrderedSkus,
} from "../../../../sku-reporting/utils/skugrReporting.js";
import { loadExcelSliceMapsForSkus } from "../../../utils/loadExcelSliceMapsForSkus.js";
import { loadSkuPreviewsIfRequested } from "../../../../../lib/excel/loadSkuPreviewsIfRequested.js";
import {
  buildSkuSalesExcelForSkus,
  type SkuSalesExcelSkuRow,
} from "../../get-sku-sales-excel/utils/buildSkuSalesExcel.js";
import type { GetSkugrSalesExcelInput } from "../schemas/getSkugrSalesExcelSchema.js";
import { orderSkugrSalesExcelRows } from "./orderSkugrSalesExcelRows.js";

export type GetSkugrSalesExcelResult =
  { ok: true; buffer: Buffer; fileName: string } | { ok: false };

export async function getSkugrSalesExcelUtil(
  input: GetSkugrSalesExcelInput,
  progress: ExcelUtilProgressOptions = {},
): Promise<GetSkugrSalesExcelResult> {
  const loaded = await loadSkugrWithOrderedSkus(input.skugrId);
  if (!loaded) return { ok: false };
  const { skugr, skus } = loaded;
  if (skus.length === 0) return { ok: false };

  const includeImages = input.includeImages === true;
  const dateFrom = toSliceDate(input.dateFrom);
  const dateTo = toSliceDate(input.dateTo);
  const warmStart = sliceDateMinusDays(dateFrom, 1);

  const maps = await loadExcelSliceMapsForSkus(
    skus.map((s) => ({ konkName: s.konkName, productId: s.productId })),
    warmStart,
    dateTo,
  );

  const [konkDoc, prodDoc] = await Promise.all([
    Konk.findOne({ name: skugr.konkName }).select("title recountDays").lean(),
    Prod.findOne({ name: skugr.prodName }).select("title").lean(),
  ]);

  const competitorTitle = (konkDoc?.title ?? "").trim();
  const producerName = (prodDoc?.title ?? "").trim();
  const rows: SkuSalesExcelSkuRow[] = skus.map((sku) => ({
    skuId: sku._id.toString(),
    title: sku.title,
    url: sku.url,
    imageUrl: sku.imageUrl,
    productId: sku.productId,
    artikul: sku.artikul,
    konkName: sku.konkName,
    competitorTitle,
    producerName,
    skugrTitle: skugr.title,
  }));

  const lookup = (kn: string, pid: string, d: Date) => getSliceItem(maps, kn, pid, d);
  const recountDays = (konkDoc?.recountDays ?? []).map(String);
  const rowsOrdered = orderSkugrSalesExcelRows(
    rows,
    input,
    dateFrom,
    dateTo,
    lookup,
    new Set(recountDays),
  );

  const previews = await loadSkuPreviewsIfRequested(
    includeImages,
    rowsOrdered.map((r) => ({ skuId: r.skuId!, imageUrl: r.imageUrl ?? "" })),
    progress.onProgress,
  );

  const { buffer } = await buildSkuSalesExcelForSkus(rowsOrdered, dateFrom, dateTo, lookup, {
    summaryMode: "bottomOnly",
    summarySalesLabel: "Загальні продажі, шт",
    summaryRevenueLabel: "Загальна виручка, грн",
    recountDays,
    metrics: input.metrics,
    includeImages,
    previews,
    onProgress: progress.onProgress,
  });

  const idPart = safeFilePart(skugr._id.toString());
  const fileName = `sku_sales_skugr_${idPart}_${formatDateHeader(dateFrom)}_${formatDateHeader(dateTo)}.xlsx`;
  return { ok: true, buffer, fileName };
}
