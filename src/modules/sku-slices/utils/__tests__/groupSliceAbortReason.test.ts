import { describe, expect, it } from "vitest";
import { BrowserOriginBlockedError } from "../../../browser/utils/browserOriginBlockedError.js";
import { PromUaRateLimitedError } from "../../../browser/promua/promua-rate-limited-error/promUaRateLimitedError.js";
import { groupSliceAbortReasonFromError } from "../groupSliceAbortReason.js";

describe("groupSliceAbortReasonFromError", () => {
  it("maps abort errors and ignores others", () => {
    expect(groupSliceAbortReasonFromError(new PromUaRateLimitedError("429"))).toBe("rate_limited");
    expect(
      groupSliceAbortReasonFromError(new BrowserOriginBlockedError("blocked", { httpStatus: 520 })),
    ).toBe("origin_blocked");
    expect(
      groupSliceAbortReasonFromError(Object.assign(new Error("x"), { code: "UNSUPPORTED_KONK" })),
    ).toBe("unsupported");
    expect(groupSliceAbortReasonFromError(new Error("network"))).toBeNull();
  });
});
