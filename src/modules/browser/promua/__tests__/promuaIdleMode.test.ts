import { describe, expect, it } from "vitest";
import { PROMUA_IDLE_MODE } from "../promuaIdleMode.js";

describe("PROMUA_IDLE_MODE", () => {
  it("is enabled until server Prom scrape is restored", () => {
    expect(PROMUA_IDLE_MODE).toBe(true);
  });
});
