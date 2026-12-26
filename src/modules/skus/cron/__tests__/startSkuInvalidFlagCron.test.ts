import { CronJob } from "cron";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("cron");
vi.mock("../../utils/runSkuInvalidFlagSync.js", () => ({
  runSkuInvalidFlagSync: vi.fn(),
}));
vi.mock("../../../sku-slices/utils/fillSkuSliceMonthsHolesUtil.js", () => ({
  fillSkuSliceMonthsHolesUtil: vi.fn(),
}));
vi.mock("../../../../cron/analytics-notifications/sendCronAnalyticsReport.js", () => ({
  sendCronAnalyticsReport: vi.fn(),
}));
vi.mock("../../../../cron/analytics-notifications/formatSkuInvalidFlagReport.js", () => ({
  formatSkuInvalidFlagReport: vi.fn(() => "invalid report"),
}));
vi.mock("../../../../cron/analytics-notifications/formatCronReports.js", () => ({
  formatCronErrorReport: vi.fn(() => "cron error"),
}));

import { runSkuInvalidFlagSync } from "../../utils/runSkuInvalidFlagSync.js";
import { fillSkuSliceMonthsHolesUtil } from "../../../sku-slices/utils/fillSkuSliceMonthsHolesUtil.js";
import { startSkuInvalidFlagCron } from "../startSkuInvalidFlagCron.js";
import { sendCronAnalyticsReport } from "../../../../cron/analytics-notifications/sendCronAnalyticsReport.js";
import { formatSkuInvalidFlagReport } from "../../../../cron/analytics-notifications/formatSkuInvalidFlagReport.js";

describe("startSkuInvalidFlagCron", () => {
  let cronCallback: (() => Promise<void>) | null = null;
  const mockedCronJob = vi.mocked(CronJob);
  const mockCronInstance = { start: vi.fn(), stop: vi.fn() };

  beforeEach(() => {
    vi.clearAllMocks();
    cronCallback = null;
    mockedCronJob.mockImplementation(function (...args: unknown[]) {
      const cb = args[1];
      if (typeof cb === "function") {
        cronCallback = cb as () => Promise<void>;
      }
      return mockCronInstance as never;
    });
    vi.mocked(fillSkuSliceMonthsHolesUtil).mockResolvedValue({
      apply: true,
      konkCount: 1,
      scannedProducts: 2,
      fixedDays: 4,
      fixedMonths: 2,
    });
    vi.mocked(runSkuInvalidFlagSync).mockResolvedValue({
      updated: 3,
      konkCount: 1,
    });
    vi.mocked(sendCronAnalyticsReport).mockResolvedValue(undefined);
  });

  it("schedules weekly Sunday 14:00 Kyiv", () => {
    startSkuInvalidFlagCron();
    expect(mockedCronJob).toHaveBeenCalledWith(
      "0 0 14 * * 0",
      expect.any(Function),
      null,
      true,
      "Europe/Kyiv",
    );
  });

  it("fills current+prev month holes before invalid flag sync", async () => {
    startSkuInvalidFlagCron();
    expect(cronCallback).toBeDefined();
    if (cronCallback) await cronCallback();

    expect(fillSkuSliceMonthsHolesUtil).toHaveBeenCalledTimes(1);
    expect(vi.mocked(fillSkuSliceMonthsHolesUtil).mock.calls[0]![0]).toEqual(
      expect.objectContaining({
        apply: true,
        dateFrom: expect.any(Date),
        dateTo: expect.any(Date),
      }),
    );
    expect(runSkuInvalidFlagSync).toHaveBeenCalledTimes(1);
    expect(vi.mocked(fillSkuSliceMonthsHolesUtil).mock.invocationCallOrder[0]!).toBeLessThan(
      vi.mocked(runSkuInvalidFlagSync).mock.invocationCallOrder[0]!,
    );
    expect(formatSkuInvalidFlagReport).toHaveBeenCalledWith(
      expect.objectContaining({
        updated: 3,
        konkCount: 1,
        fillFixedDays: 4,
        fillFixedMonths: 2,
      }),
    );
    expect(sendCronAnalyticsReport).toHaveBeenCalledWith("invalid report");
  });

  it("does not sync invalid flags when fill fails", async () => {
    vi.mocked(fillSkuSliceMonthsHolesUtil).mockRejectedValue(new Error("fill failed"));
    startSkuInvalidFlagCron();
    if (cronCallback) await cronCallback();
    expect(runSkuInvalidFlagSync).not.toHaveBeenCalled();
    expect(sendCronAnalyticsReport).toHaveBeenCalledWith("cron error");
  });
});
