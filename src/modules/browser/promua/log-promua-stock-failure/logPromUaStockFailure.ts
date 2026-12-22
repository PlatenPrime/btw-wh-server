import { createLogger } from "../../../../logging/createLogger.js";

const browserLog = createLogger({ module: "browser" });

/** Максимум warn-логов Prom stock-fail в скользящем окне 60 с. */
export const PROMUA_STOCK_FAILURE_LOGS_PER_MINUTE = 20;

const WINDOW_MS = 60_000;

export type PromUaStockFailureLogInput = {
  logLabel: string;
  productUrl: string;
  reason: string;
  htmlLength?: number;
  htmlPrice?: number | null;
  httpStatus?: number;
  graphqlTypename?: string;
  details?: string;
};

let timestamps: number[] = [];
let droppedSinceLastWarn = 0;
let lastDropWarnAt = 0;

/** Сброс rate-limiter в тестах. */
export function resetPromUaStockFailureLogForTests(now = 0): void {
  timestamps = [];
  droppedSinceLastWarn = 0;
  lastDropWarnAt = now;
}

function prune(now: number): void {
  const cutoff = now - WINDOW_MS;
  while (timestamps.length > 0 && timestamps[0]! <= cutoff) {
    timestamps.shift();
  }
}

function truncateUrl(url: string): string {
  const trimmed = url.trim();
  if (trimmed.length <= 160) {
    return trimmed;
  }
  return `${trimmed.slice(0, 160)}...`;
}

/**
 * Warn о причине Prom `-1/-1` с лимитом ≤20/мин на process.
 */
export function logPromUaStockFailure(
  input: PromUaStockFailureLogInput,
  now: number = Date.now(),
): boolean {
  prune(now);

  if (timestamps.length >= PROMUA_STOCK_FAILURE_LOGS_PER_MINUTE) {
    droppedSinceLastWarn += 1;
    if (now - lastDropWarnAt >= WINDOW_MS) {
      browserLog.warn(
        {
          dropped: droppedSinceLastWarn,
          limit: PROMUA_STOCK_FAILURE_LOGS_PER_MINUTE,
        },
        "dropped promua stock failure logs",
      );
      droppedSinceLastWarn = 0;
      lastDropWarnAt = now;
    }
    return false;
  }

  timestamps.push(now);
  browserLog.warn(
    {
      konkName: input.logLabel.trim().toLowerCase(),
      link: truncateUrl(input.productUrl),
      reason: input.reason,
      ...(input.htmlLength !== undefined ? { htmlLength: input.htmlLength } : {}),
      ...(input.htmlPrice !== undefined ? { htmlPrice: input.htmlPrice } : {}),
      ...(input.httpStatus !== undefined ? { httpStatus: input.httpStatus } : {}),
      ...(input.graphqlTypename ? { graphqlTypename: input.graphqlTypename } : {}),
      ...(input.details ? { details: input.details } : {}),
    },
    "promua stock failure",
  );
  return true;
}
