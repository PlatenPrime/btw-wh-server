import { CronJob } from "cron";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("cron");
vi.mock("../../../utils/sliceDate.js", () => ({
  toSliceDate: vi.fn((d: Date) => d),
}));
vi.mock("../../utils/runCompensatingSkuSlices.js", () => ({
  runCompensatingSkuSlices: vi.fn(),
}));
vi.mock("../../../../cron/analytics-notifications/sendCronAnalyticsReport.js", () => ({
  sendCronAnalyticsReport: vi.fn(),
}));
vi.mock("../../../../cron/analytics-notifications/formatCompensatingSlicesReport.js", () => ({
  formatCompensatingSlicesReport: vi.fn(() => "compensating report"),
}));
vi.mock("../../../sku-slices/utils/notifyFailedGroupSliceGroups.js", () => ({
  notifyFailedGroupSliceGroups: vi.fn(),
}));

const mockLogger = vi.hoisted(() => ({
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
  fatal: vi.fn(),
  debug: vi.fn(),
}));

vi.mock("../../../../logging/createLogger.js", () => ({
  createLogger: () => mockLogger,
}));

import { runCompensatingSkuSlices } from "../../utils/runCompensatingSkuSlices.js";
import { startCompensatingSlicesCron } from "../startCompensatingSlicesCron.js";
import { sendCronAnalyticsReport } from "../../../../cron/analytics-notifications/sendCronAnalyticsReport.js";
import { formatCompensatingSlicesReport } from "../../../../cron/analytics-notifications/formatCompensatingSlicesReport.js";
import {
  clearCompensatingRunsForTests,
  tryAcquireCompensatingProcessRun,
} from "../../utils/compensatingRunStatus.js";
import { notifyFailedGroupSliceGroups } from "../../../sku-slices/utils/notifyFailedGroupSliceGroups.js";

describe("startCompensatingSlicesCron", () => {
  const cronCallbacks: Array<() => Promise<void>> = [];
  const mockedCronJob = vi.mocked(CronJob);
  const mockCronInstance = { start: vi.fn(), stop: vi.fn() };

  beforeEach(() => {
    vi.clearAllMocks();
    cronCallbacks.length = 0;
    clearCompensatingRunsForTests();
    mockedCronJob.mockImplementation(function (...args: unknown[]) {
      const cb = args[1];
      if (typeof cb === "function") {
        cronCallbacks.push(cb as () => Promise<void>);
      }
      return mockCronInstance as never;
    });
    vi.mocked(runCompensatingSkuSlices).mockResolvedValue({
      refetched: 2,
      updated: 1,
    });
    vi.mocked(sendCronAnalyticsReport).mockResolvedValue(undefined);
    vi.mocked(notifyFailedGroupSliceGroups).mockResolvedValue(undefined);
  });

  afterEach(() => {
    clearCompensatingRunsForTests();
  });

  it("creates a single CronJob at 12:00 Kiev", () => {
    startCompensatingSlicesCron();

    expect(mockedCronJob).toHaveBeenCalledWith(
      "0 0 12 * * *",
      expect.any(Function),
      null,
      true,
      "Europe/Kiev",
    );
    expect(mockedCronJob).toHaveBeenCalledTimes(1);
    expect(mockedCronJob).not.toHaveBeenCalledWith(
      "0 30 10 * * *",
      expect.anything(),
      expect.anything(),
      expect.anything(),
      expect.anything(),
    );
    expect(mockedCronJob).not.toHaveBeenCalledWith(
      "0 0 15 * * *",
      expect.anything(),
      expect.anything(),
      expect.anything(),
      expect.anything(),
    );
  });

  it("runs sku compensation on 12:00 tick with pass label", async () => {
    startCompensatingSlicesCron();
    expect(cronCallbacks[0]).toBeDefined();
    await cronCallbacks[0]!();

    expect(runCompensatingSkuSlices).toHaveBeenCalledTimes(1);
    const skuDate = vi.mocked(runCompensatingSkuSlices).mock.calls[0]![0];
    expect(skuDate).toBeInstanceOf(Date);
    expect(formatCompensatingSlicesReport).toHaveBeenCalledWith(
      expect.objectContaining({ pass: "12:00" }),
    );
    expect(sendCronAnalyticsReport).toHaveBeenCalledWith("compensating report");
    expect(notifyFailedGroupSliceGroups).not.toHaveBeenCalled();
  });

  it("notifies telegram for failed compensation group listings", async () => {
    vi.mocked(runCompensatingSkuSlices).mockResolvedValue({
      refetched: 1,
      updated: 0,
      failedGroupsByKonk: {
        partymall: [{ skugrId: "g1", url: "https://partymall.ua/g1" }],
      },
    });
    startCompensatingSlicesCron();
    await cronCallbacks[0]!();
    expect(notifyFailedGroupSliceGroups).toHaveBeenCalledWith({
      konkName: "partymall",
      failedGroups: [{ skugrId: "g1", url: "https://partymall.ua/g1" }],
      context: "compensation",
    });
  });

  it("skips tick when previous compensation run is still active", async () => {
    tryAcquireCompensatingProcessRun();
    startCompensatingSlicesCron();
    await cronCallbacks[0]!();

    expect(runCompensatingSkuSlices).not.toHaveBeenCalled();
    expect(mockLogger.warn).toHaveBeenCalledWith(
      { pass: "12:00" },
      "compensating slices skipped: previous run still active",
    );
  });

  it("releases process lock after a failed tick so the next pass can run", async () => {
    vi.mocked(runCompensatingSkuSlices).mockRejectedValueOnce(new Error("boom"));
    startCompensatingSlicesCron();
    await cronCallbacks[0]!();
    await cronCallbacks[0]!();
    expect(runCompensatingSkuSlices).toHaveBeenCalledTimes(2);
  });
});
