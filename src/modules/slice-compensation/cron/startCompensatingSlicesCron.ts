import { CronJob } from "cron";
import { formatCompensatingSlicesReport } from "../../../cron/analytics-notifications/formatCompensatingSlicesReport.js";
import { formatCronErrorReport } from "../../../cron/analytics-notifications/formatCronReports.js";
import { sendCronAnalyticsReport } from "../../../cron/analytics-notifications/sendCronAnalyticsReport.js";
import { createLogger } from "../../../logging/createLogger.js";
import { toSliceDate } from "../../../utils/sliceDate.js";
import {
  releaseCompensatingProcessRun,
  tryAcquireCompensatingProcessRun,
} from "../utils/compensatingRunStatus.js";
import { runCompensatingSkuSlices } from "../utils/runCompensatingSkuSlices.js";
import { notifyFailedGroupSliceGroups } from "../../sku-slices/utils/notifyFailedGroupSliceGroups.js";

const log = createLogger({ module: "slice-compensation", job: "cron" });

export type CompensatingCronPass = "10:30";

async function runCompensatingCronPass(pass: CompensatingCronPass): Promise<void> {
  if (!tryAcquireCompensatingProcessRun()) {
    log.warn({ pass }, "compensating slices skipped: previous run still active");
    return;
  }
  try {
    const sliceDate = toSliceDate(new Date());
    const sliceDateLabel = sliceDate.toISOString().slice(0, 10);
    log.info({ sliceDateLabel, pass }, "starting compensating slices");
    const sku = await runCompensatingSkuSlices(sliceDate);
    log.info({ sku, pass }, "compensating slices completed");
    await sendCronAnalyticsReport(
      formatCompensatingSlicesReport({
        sliceDateLabel,
        sku,
        pass,
      }),
    );
    if (sku.failedGroupsByKonk) {
      for (const [konkName, failedGroups] of Object.entries(sku.failedGroupsByKonk)) {
        await notifyFailedGroupSliceGroups({
          konkName,
          failedGroups,
          context: "compensation",
        });
      }
    }
  } catch (error) {
    log.error({ err: error, pass }, "compensating slices cron failed");
    await sendCronAnalyticsReport(formatCronErrorReport(`Compensating slices (${pass})`, error));
  } finally {
    releaseCompensatingProcessRun();
  }
}

function startPassCron(schedule: string, pass: CompensatingCronPass): CronJob {
  const job = new CronJob(
    schedule,
    async () => {
      await runCompensatingCronPass(pass);
    },
    null,
    true,
    "Europe/Kiev",
  );
  log.info({ schedule, timezone: "Europe/Kiev", pass }, "cron started");
  return job;
}

/**
 * Компенсирующие срезы: 10:30 Europe/Kiev — повторный опрос позиций
 * с недостоверными данными в сегодняшних SkuSliceMonth.
 * Если предыдущий прогон ещё идёт, тик skip. Внеочередной запуск — `slice-compensation.run`.
 */
export function startCompensatingSlicesCron(): CronJob[] {
  return [startPassCron("0 30 10 * * *", "10:30")];
}
