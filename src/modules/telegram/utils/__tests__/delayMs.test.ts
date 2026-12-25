import { afterEach, describe, expect, it, vi } from "vitest";
import { delayMs } from "../delayMs.js";

describe("delayMs", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("resolves after the given timeout", async () => {
    vi.useFakeTimers();
    const pending = delayMs(500);
    let isResolved = false;
    void pending.then(() => {
      isResolved = true;
    });

    await vi.advanceTimersByTimeAsync(499);
    expect(isResolved).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    await pending;
    expect(isResolved).toBe(true);
  });
});
