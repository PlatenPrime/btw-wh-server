import type { FailedGroupSliceRef } from "../../modules/sku-slices/utils/failedGroupSliceRef.js";

/**
 * TG: группы, чьи листинги не открылись после ретраев.
 * Длинный список режется `sendCronAnalyticsReport` / chunkTelegramMessage.
 */
export function formatFailedGroupSliceReport(args: {
  konkName: string;
  failedGroups: readonly FailedGroupSliceRef[];
  context: "night" | "compensation";
}): string {
  const header =
    args.context === "compensation"
      ? `⚠️ Compensation group listings failed — ${args.konkName}`
      : `⚠️ SKU slices group listings failed — ${args.konkName}`;
  const lines = [header, `Failed groups: ${args.failedGroups.length}`];
  for (const group of args.failedGroups) {
    const url = group.url.trim() || "(empty url)";
    lines.push(`${group.skugrId} ${url}`);
  }
  return lines.join("\n");
}
