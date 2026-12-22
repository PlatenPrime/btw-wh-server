import { beforeEach, describe, expect, it, vi } from "vitest";

const mockWarn = vi.hoisted(() => vi.fn());

vi.mock("../../../../../logging/createLogger.js", () => ({
  createLogger: () => ({
    warn: mockWarn,
    error: vi.fn(),
    info: vi.fn(),
    debug: vi.fn(),
  }),
}));

import {
  logPromUaStockFailure,
  PROMUA_STOCK_FAILURE_LOGS_PER_MINUTE,
  resetPromUaStockFailureLogForTests,
} from "../logPromUaStockFailure.js";

describe("logPromUaStockFailure", () => {
  beforeEach(() => {
    mockWarn.mockClear();
    resetPromUaStockFailureLogForTests(0);
  });

  it("uses Date.now when timestamp is omitted", () => {
    expect(
      logPromUaStockFailure({
        logLabel: "balun",
        productUrl: "https://balun.com.ua/p1",
        reason: "empty_html",
      }),
    ).toBe(true);
    expect(mockWarn).toHaveBeenCalledWith(
      expect.objectContaining({ reason: "empty_html" }),
      "promua stock failure",
    );
  });

  it("logs reason and optional fields", () => {
    const logged = logPromUaStockFailure(
      {
        logLabel: " Balun ",
        productUrl: "https://balun.com.ua/p1",
        reason: "oos_missing_html_price",
        htmlLength: 12,
        htmlPrice: null,
        httpStatus: 200,
        graphqlTypename: "ProductNotOrderableError",
        details: "x",
      },
      1,
    );
    expect(logged).toBe(true);
    expect(mockWarn).toHaveBeenCalledWith(
      expect.objectContaining({
        konkName: "balun",
        reason: "oos_missing_html_price",
        htmlLength: 12,
        htmlPrice: null,
        httpStatus: 200,
        graphqlTypename: "ProductNotOrderableError",
        details: "x",
      }),
      "promua stock failure",
    );
  });

  it("truncates long urls and drops after the per-minute limit", () => {
    const longUrl = `https://balun.com.ua/${"a".repeat(200)}`;
    logPromUaStockFailure({ logLabel: "balun", productUrl: longUrl, reason: "empty_html" }, 1);
    expect(mockWarn.mock.calls[0]?.[0].link.endsWith("...")).toBe(true);

    resetPromUaStockFailureLogForTests(0);
    mockWarn.mockClear();
    for (let i = 0; i < PROMUA_STOCK_FAILURE_LOGS_PER_MINUTE; i += 1) {
      expect(
        logPromUaStockFailure(
          { logLabel: "balun", productUrl: "https://x", reason: "empty_html" },
          10 + i,
        ),
      ).toBe(true);
    }
    expect(
      logPromUaStockFailure(
        { logLabel: "balun", productUrl: "https://x", reason: "empty_html" },
        40,
      ),
    ).toBe(false);
    expect(
      logPromUaStockFailure(
        { logLabel: "balun", productUrl: "https://x", reason: "empty_html" },
        40 + 60_000,
      ),
    ).toBe(true);
  });

  it("warns about dropped failure logs after a full window", () => {
    for (let i = 0; i < PROMUA_STOCK_FAILURE_LOGS_PER_MINUTE; i += 1) {
      logPromUaStockFailure(
        { logLabel: "balun", productUrl: "https://x", reason: "empty_html" },
        1 + i,
      );
    }
    mockWarn.mockClear();
    expect(
      logPromUaStockFailure(
        { logLabel: "balun", productUrl: "https://x", reason: "empty_html" },
        60_000,
      ),
    ).toBe(false);
    expect(mockWarn).toHaveBeenCalledWith(
      expect.objectContaining({ dropped: 1, limit: PROMUA_STOCK_FAILURE_LOGS_PER_MINUTE }),
      "dropped promua stock failure logs",
    );
  });
});
