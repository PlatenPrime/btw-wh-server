import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../../utils/delay.js", () => ({
  delay: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("../../../../utils/jitterMs.js", () => ({
  jitterMs: vi.fn(() => 100),
}));

const { logModuleInfo } = vi.hoisted(() => ({
  logModuleInfo: vi.fn(),
}));

vi.mock("../../../../logging/logModuleError.js", () => ({
  logModuleInfo,
  logModuleDebug: vi.fn(),
  logModuleWarn: vi.fn(),
  logModuleError: vi.fn(),
}));
vi.mock("../../../browser/promua/promuaIdleMode.js", () => ({
  PROMUA_IDLE_MODE: false,
  isPromUaIdleSliceKonk: vi.fn(() => false),
}));

import { delay } from "../../../../utils/delay.js";
import { jitterMs } from "../../../../utils/jitterMs.js";
import { isPromUaIdleSliceKonk } from "../../../browser/promua/promuaIdleMode.js";
import {
  buildCompensatingDataKeyQueue,
  runCompensatingSliceRefetchLoop,
} from "../compensatingSliceRunner.js";

describe("buildCompensatingDataKeyQueue", () => {
  const excluded = new Set(["yumi"]);
  const shouldInclude = (item: unknown) =>
    typeof item === "object" && item !== null && (item as { stock?: number }).stock === -1;

  it("queues data keys for included items", () => {
    const queue = buildCompensatingDataKeyQueue(
      [
        {
          konkName: "air",
          data: {
            P1: { stock: -1, price: -1 },
            P2: { stock: 5, price: 10 },
          },
        },
      ],
      excluded,
      shouldInclude,
    );

    expect(queue).toEqual([{ konkName: "air", dataKey: "P1" }]);
  });

  it("skips excluded competitors (normalized)", () => {
    const queue = buildCompensatingDataKeyQueue(
      [
        {
          konkName: " Yumi ",
          data: { P1: { stock: -1, price: -1 } },
        },
        {
          konkName: "air",
          data: { P2: { stock: -1, price: -1 } },
        },
      ],
      excluded,
      shouldInclude,
    );

    expect(queue).toEqual([{ konkName: "air", dataKey: "P2" }]);
  });

  it("handles missing konkName and data", () => {
    const queue = buildCompensatingDataKeyQueue(
      [{ konkName: undefined as unknown as string, data: undefined }],
      excluded,
      () => true,
    );

    expect(queue).toEqual([]);
  });

  it("returns empty queue for empty docs", () => {
    expect(buildCompensatingDataKeyQueue([], excluded, shouldInclude)).toEqual([]);
  });
});

describe("runCompensatingSliceRefetchLoop", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns zero stats for empty queue", async () => {
    const processItem = vi.fn();

    const stats = await runCompensatingSliceRefetchLoop([], processItem);

    expect(stats).toEqual({ refetched: 0, updated: 0 });
    expect(processItem).not.toHaveBeenCalled();
    expect(delay).not.toHaveBeenCalled();
  });

  it("aggregates stats from processItem", async () => {
    const processItem = vi
      .fn()
      .mockResolvedValueOnce({ refetched: 1, updated: 0 })
      .mockResolvedValueOnce({ refetched: 1, updated: 1 });

    const queue = [
      { konkName: "air", dataKey: "P1" },
      { konkName: "air", dataKey: "P2" },
    ];
    const stats = await runCompensatingSliceRefetchLoop(queue, processItem);

    expect(stats).toEqual({ refetched: 2, updated: 1 });
    expect(processItem).toHaveBeenCalledTimes(2);
    expect(processItem).toHaveBeenNthCalledWith(1, queue[0]);
    expect(processItem).toHaveBeenNthCalledWith(2, queue[1]);
    expect(logModuleInfo).toHaveBeenCalledWith(
      "slice-compensation",
      "compensating slice refetch item start",
      {
        index: 1,
        total: 2,
        konkName: "air",
        dataKey: "P1",
      },
    );
    expect(logModuleInfo).toHaveBeenCalledWith(
      "slice-compensation",
      "compensating slice refetch item done",
      {
        index: 1,
        total: 2,
        konkName: "air",
        dataKey: "P1",
        refetched: 1,
        updated: 0,
      },
    );
    expect(logModuleInfo).toHaveBeenCalledWith(
      "slice-compensation",
      "compensating slice refetch item done",
      {
        index: 2,
        total: 2,
        konkName: "air",
        dataKey: "P2",
        refetched: 1,
        updated: 1,
      },
    );
  });

  it("delays between items but not after the last (explicit override)", async () => {
    const processItem = vi.fn().mockResolvedValue({ refetched: 0, updated: 0 });
    const queue = [
      { konkName: "a", dataKey: "1" },
      { konkName: "a", dataKey: "2" },
      { konkName: "a", dataKey: "3" },
    ];

    await runCompensatingSliceRefetchLoop(queue, processItem, {
      minMs: 10,
      maxMs: 20,
    });

    expect(delay).toHaveBeenCalledTimes(2);
    expect(jitterMs).toHaveBeenCalledWith(10, 20);
    expect(vi.mocked(delay).mock.calls[0]![0]).toBe(100);
  });

  it("paces after a Prom item instead of next-item air jitter", async () => {
    const processItem = vi.fn().mockResolvedValue({ refetched: 0, updated: 0 });
    const queue = [
      { konkName: "balun", dataKey: "1" },
      { konkName: "air", dataKey: "2" },
    ];

    await runCompensatingSliceRefetchLoop(queue, processItem);

    expect(delay).toHaveBeenCalledTimes(1);
    expect(vi.mocked(delay).mock.calls[0]![0] as number).toBeGreaterThanOrEqual(3600);
  });

  it("does not delay after a Prom item while idle", async () => {
    vi.mocked(isPromUaIdleSliceKonk).mockReturnValueOnce(true);
    const processItem = vi.fn().mockResolvedValue({ refetched: 0, updated: 0 });
    const queue = [
      { konkName: "balun", dataKey: "1" },
      { konkName: "air", dataKey: "2" },
    ];

    await runCompensatingSliceRefetchLoop(queue, processItem);

    expect(delay).not.toHaveBeenCalled();
    expect(jitterMs).not.toHaveBeenCalled();
  });

  it("resolves jitter by next item konkName when current item is not Prom", async () => {
    const processItem = vi.fn().mockResolvedValue({ refetched: 0, updated: 0 });
    const queue = [
      { konkName: "perfect", dataKey: "1" },
      { konkName: "air", dataKey: "2" },
    ];

    await runCompensatingSliceRefetchLoop(queue, processItem);

    expect(delay).toHaveBeenCalledTimes(1);
    expect(jitterMs).toHaveBeenCalledWith(2000, 5000);
  });

  it("resolves default jitter when next item is non-air", async () => {
    const processItem = vi.fn().mockResolvedValue({ refetched: 0, updated: 0 });
    const queue = [
      { konkName: "air", dataKey: "1" },
      { konkName: "balun", dataKey: "2" },
    ];

    await runCompensatingSliceRefetchLoop(queue, processItem);

    expect(jitterMs).toHaveBeenCalledWith(500, 1500);
  });

  it("does not delay for single-item queue", async () => {
    const processItem = vi.fn().mockResolvedValue({ refetched: 1, updated: 0 });

    await runCompensatingSliceRefetchLoop([{ konkName: "air", dataKey: "P1" }], processItem);

    expect(processItem).toHaveBeenCalledTimes(1);
    expect(delay).not.toHaveBeenCalled();
  });
});
