import { CronJob } from "cron";
import { formatCronErrorReport } from "../../../cron/analytics-notifications/formatCronReports.js";
import { formatPackFlipReport } from "../../../cron/analytics-notifications/formatPackFlipReport.js";
import type { KonkSliceStats } from "../../../cron/analytics-notifications/formatKonkSliceStats.js";
import {
  formatSkuKonkSliceReport,
  formatSkuSlicesExcludedReport,
} from "../../../cron/analytics-notifications/formatSkuSlicesReport.js";
import { sendCronAnalyticsReport } from "../../../cron/analytics-notifications/sendCronAnalyticsReport.js";
import { notifyFailedGroupSliceGroups } from "../utils/notifyFailedGroupSliceGroups.js";
import { createLogger } from "../../../logging/createLogger.js";
import { toNextKyivSliceDate } from "../../../utils/sliceDate.js";
import { Sku } from "../../skus/models/Sku.js";
import { runSkuSliceForKonkUtil } from "../utils/runSkuSliceForKonkUtil.js";
import { runSkuSlicePostCorrectionsUtil } from "../utils/runSkuSlicePostCorrectionsUtil.js";
import {
  getExcludedCompetitorSet,
  normalizeCompetitorName,
} from "../../slices/config/excludedCompetitors.js";

const log = createLogger({ module: "sku-slices", job: "cron" });

async function runAndReportKonkSlice(konkName: string, sliceDate: Date): Promise<KonkSliceStats> {
  const r = await runSkuSliceForKonkUtil(konkName, sliceDate);
  const stats: KonkSliceStats = {
    konkName,
    count: r.count,
    errors: r.errors,
    invalid: r.invalid,
    total: r.total,
    ...(r.abortReason ? { abortReason: r.abortReason } : {}),
  };
  await sendCronAnalyticsReport(formatSkuKonkSliceReport(stats));
  if (r.failedGroups && r.failedGroups.length > 0) {
    await notifyFailedGroupSliceGroups({
      konkName,
      failedGroups: r.failedGroups,
      context: "night",
    });
  }
  return stats;
}

export async function runSkuSlicesForKonkNames(
  konkNames: string[],
  sliceDate: Date,
): Promise<KonkSliceStats[]> {
  return Promise.all(konkNames.map((k) => runAndReportKonkSlice(k, sliceDate)));
}

/**
 * Ежедневно в 20:00 по Киеву: параллельно срез по каждому konkName, для которого есть SKU.
 * Ключ дня среза — следующий календарный день в Киеве (как при старом запуске в полночь).
 * TG: отдельное сообщение после каждого konk (+ excluded в начале, если есть).
 * После всех срезов — post-pass (pack-flip perfect, manufacturer rollup).
 */
export function startSkuSlicesCron(): CronJob {
  const job = new CronJob(
    "0 0 20 * * *",
    async () => {
      try {
        const names = await Sku.distinct("konkName");
        const excluded = getExcludedCompetitorSet("skuSlices");
        const uniqueNormalized = new Set<string>();
        const konkNames = names
          .map((n) => (typeof n === "string" ? n.trim() : ""))
          .filter((name) => name.length > 0)
          .filter((name) => {
            const normalized = normalizeCompetitorName(name);
            if (excluded.has(normalized) || uniqueNormalized.has(normalized)) {
              return false;
            }
            uniqueNormalized.add(normalized);
            return true;
          });
        const excludedFromData = names
          .map((n) => (typeof n === "string" ? n.trim() : ""))
          .filter((name) => name.length > 0)
          .filter((name) => excluded.has(normalizeCompetitorName(name)));

        log.info({ konkCount: konkNames.length }, "starting sku slices");
        if (excludedFromData.length > 0) {
          log.info({ excludedCompetitors: excludedFromData }, "excluded competitors");
          await sendCronAnalyticsReport(formatSkuSlicesExcludedReport(excludedFromData));
        }

        const sliceDate = toNextKyivSliceDate(new Date());
        const results = await runSkuSlicesForKonkNames(konkNames, sliceDate);
        log.info({ results }, "sku slices completed");
        await runSkuSlicePostCorrectionsUtil({
          dateFrom: sliceDate,
          dateTo: sliceDate,
          apply: true,
          rollupKonkNames: konkNames,
          hooks: {
            onPackFlipSuccess: async (review) => {
              await sendCronAnalyticsReport(formatPackFlipReport(review));
            },
            onPackFlipError: async (konkName, reviewError) => {
              log.error({ err: reviewError, konkName }, "pack-flip review failed");
              await sendCronAnalyticsReport(
                formatCronErrorReport(`Pack-flip review (${konkName})`, reviewError),
              );
            },
          },
        });
      } catch (error) {
        log.error({ err: error }, "sku slices cron failed");
        await sendCronAnalyticsReport(formatCronErrorReport("SKU slices", error));
      }
    },
    null,
    true,
    "Europe/Kiev",
  );

  log.info({ schedule: "0 0 20 * * *", timezone: "Europe/Kiev" }, "cron started");
  return job;
}
