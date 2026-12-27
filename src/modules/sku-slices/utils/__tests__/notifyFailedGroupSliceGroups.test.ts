import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../../cron/analytics-notifications/sendCronAnalyticsReport.js", () => ({
  sendCronAnalyticsReport: vi.fn(),
}));

import { sendCronAnalyticsReport } from "../../../../cron/analytics-notifications/sendCronAnalyticsReport.js";
import { notifyFailedGroupSliceGroups } from "../notifyFailedGroupSliceGroups.js";

describe("notifyFailedGroupSliceGroups", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("skips empty failed list", async () => {
    await notifyFailedGroupSliceGroups({
      konkName: "partymall",
      failedGroups: [],
      context: "night",
    });
    expect(sendCronAnalyticsReport).not.toHaveBeenCalled();
  });

  it("sends formatted report", async () => {
    vi.mocked(sendCronAnalyticsReport).mockResolvedValue(undefined);
    await notifyFailedGroupSliceGroups({
      konkName: "partymall",
      failedGroups: [{ skugrId: "g1", url: "https://partymall.ua/g" }],
      context: "night",
    });
    expect(sendCronAnalyticsReport).toHaveBeenCalledWith(expect.stringContaining("partymall"));
  });

  it("swallows telegram send errors", async () => {
    vi.mocked(sendCronAnalyticsReport).mockRejectedValue(new Error("tg down"));
    await expect(
      notifyFailedGroupSliceGroups({
        konkName: "partymall",
        failedGroups: [{ skugrId: "g1", url: "u" }],
        context: "compensation",
      }),
    ).resolves.toBeUndefined();
  });
});
