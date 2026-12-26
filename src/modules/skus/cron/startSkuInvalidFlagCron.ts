import { CronJob } from "cron";
import { formatCronErrorReport } from "../../../cron/analytics-notifications/formatCronReports.js";
import { formatSkuInvalidFlagReport } from "../../../cron/analytics-notifications/formatSkuInvalidFlagReport.js";
import { sendCronAnalyticsReport } from "../../../cron/analytics-notifications/sendCronAnalyticsReport.js";
import { createLogger } from "../../../logging/createLogger.js";
import { fillSkuSliceMonthsHolesUtil } from "../../sku-slices/utils/fillSkuSliceMonthsHolesUtil.js";
import { resolveSkuSliceHoleFillCronWindow } from "../../sku-slices/utils/fillSkuSliceMonthHoles.js";
import { runSkuInvalidFlagSync } from "../utils/runSkuInvalidFlagSync.js";

const log = createLogger({ module: "skus", job: "cron" });

/**
 * Еженедельно в воскресенье 14:00 по Киеву:
 * fill внутренних дырок months за текущий+предыдущий месяц, затем пересчёт Sku.isInvalid.
 */
export function startSkuInvalidFlagCron(): CronJob {
  const job = new CronJob(
    "0 0 14 * * 0",
    async () => {
      try {
        const now = new Date();
        const window = resolveSkuSliceHoleFillCronWindow(now);
        const fill = await fillSkuSliceMonthsHolesUtil({
          apply: true,
          dateFrom: window.dateFrom,
          dateTo: window.dateTo,
        });
        log.info(
          { fillFixedDays: fill.fixedDays, fillFixedMonths: fill.fixedMonths },
          "sku slice month holes filled",
        );

        const r = await runSkuInvalidFlagSync(now);
        log.info(
          { updatedSku: r.updated, konkCount: r.konkCount },
          "sku invalid flag sync completed",
        );
        await sendCronAnalyticsReport(
          formatSkuInvalidFlagReport({
            ...r,
            fillFixedDays: fill.fixedDays,
            fillFixedMonths: fill.fixedMonths,
          }),
        );
      } catch (error) {
        log.error({ err: error }, "sku invalid flag cron failed");
        await sendCronAnalyticsReport(formatCronErrorReport("Sku invalid flag sync", error));
      }
    },
    null,
    true,
    "Europe/Kyiv",
  );

  log.info({ schedule: "0 0 14 * * 0", timezone: "Europe/Kyiv" }, "cron started");
  return job;
}
