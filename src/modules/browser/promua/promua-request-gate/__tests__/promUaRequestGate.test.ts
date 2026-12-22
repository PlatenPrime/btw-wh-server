import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../../../utils/delay.js", () => ({
  delay: vi.fn().mockResolvedValue(undefined),
}));

import { delay } from "../../../../../utils/delay.js";
import { PromUaRateLimitedError } from "../../promua-rate-limited-error/promUaRateLimitedError.js";
import {
  getPromUaRequestGateStateForTests,
  notePromUaRateLimited,
  resetPromUaRequestGateForTests,
  runPromUaHttpRequest,
  throwIfPromUaHttpRateLimited,
} from "../promUaRequestGate.js";

describe("promUaRequestGate", () => {
  afterEach(() => {
    resetPromUaRequestGateForTests({ minHttpGapMs: 0, cooldownMs: 0 });
    vi.mocked(delay).mockClear();
  });

  it("runs requests serially", async () => {
    resetPromUaRequestGateForTests({ minHttpGapMs: 0, cooldownMs: 0 });
    const order: number[] = [];
    let releaseFirst!: () => void;
    const firstGate = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });

    const first = runPromUaHttpRequest(async () => {
      order.push(1);
      await firstGate;
      order.push(2);
      return "a";
    });
    const second = runPromUaHttpRequest(async () => {
      order.push(3);
      return "b";
    });

    await vi.waitFor(() => {
      expect(order).toEqual([1]);
    });
    releaseFirst();
    await expect(Promise.all([first, second])).resolves.toEqual(["a", "b"]);
    expect(order).toEqual([1, 2, 3]);
  });

  it("waits the configured HTTP gap between requests", async () => {
    resetPromUaRequestGateForTests({ minHttpGapMs: 300, cooldownMs: 0 });
    await runPromUaHttpRequest(async () => "first");
    await runPromUaHttpRequest(async () => "second");
    expect(delay).toHaveBeenCalled();
    const waited = vi.mocked(delay).mock.calls.some((call) => (call[0] as number) > 0);
    expect(waited).toBe(true);
  });

  it("skips gap wait when min gap is 0", async () => {
    resetPromUaRequestGateForTests({ minHttpGapMs: 0, cooldownMs: 0 });
    await runPromUaHttpRequest(async () => "first");
    await runPromUaHttpRequest(async () => "second");
    expect(delay).not.toHaveBeenCalled();
  });

  it("notes cooldown after 429 and throws typed error", () => {
    resetPromUaRequestGateForTests({ minHttpGapMs: 0, cooldownMs: 60_000 });
    const before = Date.now();
    expect(() => throwIfPromUaHttpRateLimited(200, "https://x")).not.toThrow();
    expect(() => throwIfPromUaHttpRateLimited(429, "https://balun.com.ua/p1")).toThrow(
      PromUaRateLimitedError,
    );
    const state = getPromUaRequestGateStateForTests();
    expect(state.cooldownUntil).toBeGreaterThanOrEqual(before + 60_000);
  });

  it("waits cooldown before the next request", async () => {
    resetPromUaRequestGateForTests({ minHttpGapMs: 0, cooldownMs: 5_000 });
    notePromUaRateLimited();
    await runPromUaHttpRequest(async () => "after");
    expect(delay).toHaveBeenCalled();
    expect((vi.mocked(delay).mock.calls[0]![0] as number) > 0).toBe(true);
  });

  it("reset without options reads gap from env and falls back on invalid values", () => {
    const prevGap = process.env.PROMUA_HTTP_GAP_MS;
    const prevCooldown = process.env.PROMUA_RATE_LIMIT_COOLDOWN_MS;
    try {
      process.env.PROMUA_HTTP_GAP_MS = "150";
      resetPromUaRequestGateForTests();
      expect(getPromUaRequestGateStateForTests().minHttpGapMs).toBe(150);

      process.env.PROMUA_HTTP_GAP_MS = "  ";
      resetPromUaRequestGateForTests();
      expect(getPromUaRequestGateStateForTests().minHttpGapMs).toBe(300);

      process.env.PROMUA_HTTP_GAP_MS = "nope";
      resetPromUaRequestGateForTests();
      expect(getPromUaRequestGateStateForTests().minHttpGapMs).toBe(300);

      process.env.PROMUA_HTTP_GAP_MS = "-1";
      resetPromUaRequestGateForTests();
      expect(getPromUaRequestGateStateForTests().minHttpGapMs).toBe(300);
    } finally {
      process.env.PROMUA_HTTP_GAP_MS = prevGap;
      process.env.PROMUA_RATE_LIMIT_COOLDOWN_MS = prevCooldown;
    }
  });

  it("releases the mutex when the request throws", async () => {
    resetPromUaRequestGateForTests({ minHttpGapMs: 0, cooldownMs: 0 });
    await expect(
      runPromUaHttpRequest(async () => {
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");
    await expect(runPromUaHttpRequest(async () => "ok")).resolves.toBe("ok");
  });
});
