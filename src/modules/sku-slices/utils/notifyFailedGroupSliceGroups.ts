import { formatFailedGroupSliceReport } from "../../../cron/analytics-notifications/formatFailedGroupSliceReport.js";
import { sendCronAnalyticsReport } from "../../../cron/analytics-notifications/sendCronAnalyticsReport.js";
import { createLogger } from "../../../logging/createLogger.js";
import type { FailedGroupSliceRef } from "./failedGroupSliceRef.js";

/**
 * TG по группам, которые не открылись. Сбой отправки не валит срез.
 */
export async function notifyFailedGroupSliceGroups(args: {
  konkName: string;
  failedGroups: readonly FailedGroupSliceRef[];
  context: "night" | "compensation";
}): Promise<void> {
  if (args.failedGroups.length === 0) {
    return;
  }
  const log = createLogger({ module: "sku-slices", konkName: args.konkName });
  try {
    await sendCronAnalyticsReport(formatFailedGroupSliceReport(args));
  } catch (err) {
    log.error(
      { err: err instanceof Error ? err.message : String(err), context: args.context },
      "failed group slice telegram notify failed",
    );
  }
}
