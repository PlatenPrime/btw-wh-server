import { describe, expect, it } from "vitest";
import {
  PROMUA_SERVER_IDLE_CODE,
  PromUaServerIdleError,
  isPromUaServerIdleError,
} from "../promuaServerIdleError.js";

describe("PromUaServerIdleError", () => {
  it("exposes code and default message", () => {
    const err = new PromUaServerIdleError();
    expect(err.name).toBe("PromUaServerIdleError");
    expect(err.code).toBe(PROMUA_SERVER_IDLE_CODE);
    expect(err.message).toMatch(/idle/);
    expect(isPromUaServerIdleError(err)).toBe(true);
    expect(isPromUaServerIdleError(new Error("x"))).toBe(false);
  });
});
