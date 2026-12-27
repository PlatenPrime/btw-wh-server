import { loadProdDisplayTitlesByName } from "../../../sku-reporting/utils/prodDisplayTitles.js";
import { Skugr } from "../../../skugrs/models/Skugr.js";
import { loadKonkTitleByKonkNames } from "../../../skus/utils/loadKonkTitleByKonkNames.js";
import { buildSkugrsExportExcel, type SkugrsExportExcelRow } from "./buildSkugrsExportExcel.js";

export function skugrSkuCount(skus: unknown): number {
  return Array.isArray(skus) ? skus.length : 0;
}

export async function getSkugrsExportExcelUtil(): Promise<{
  buffer: Buffer;
  fileName: string;
}> {
  const groups = await Skugr.find().sort({ title: 1 }).lean().exec();
  const konkTitleByName = await loadKonkTitleByKonkNames(groups.map((g) => g.konkName));
  const prodTitleByName = await loadProdDisplayTitlesByName(groups.map((g) => g.prodName));

  const rows: SkugrsExportExcelRow[] = groups.map((g) => ({
    title: g.title,
    konkTitle: konkTitleByName.get(g.konkName) ?? "",
    prodTitle: prodTitleByName.get(g.prodName) ?? g.prodName,
    url: g.url,
    skuCount: skugrSkuCount(g.skus),
  }));

  return buildSkugrsExportExcel(rows);
}
