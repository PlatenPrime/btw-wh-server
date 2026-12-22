import { delay } from "../../../../utils/delay.js";
import {
  PROMUA_MIN_HTTP_GAP_MS,
  PROMUA_RATE_LIMIT_COOLDOWN_MS,
} from "../../../slices/config/promUaScrapeThrottle.js";
import { PromUaRateLimitedError } from "../promua-rate-limited-error/promUaRateLimitedError.js";

let mutex: Promise<void> = Promise.resolve();
let lastHttpAt = 0;
let cooldownUntil = 0;

function readNonNegativeMsEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === "") {
    return fallback;
  }
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return fallback;
  }
  return parsed;
}

function defaultMinHttpGapMs(): number {
  return readNonNegativeMsEnv("PROMUA_HTTP_GAP_MS", PROMUA_MIN_HTTP_GAP_MS);
}

function defaultCooldownMs(): number {
  return readNonNegativeMsEnv("PROMUA_RATE_LIMIT_COOLDOWN_MS", PROMUA_RATE_LIMIT_COOLDOWN_MS);
}

let minHttpGapMs = defaultMinHttpGapMs();
let cooldownMs = defaultCooldownMs();

function nowMs(): number {
  return Date.now();
}

/** Test hook: reset mutex/gap/cooldown. Default restores env/production timings. */
export function resetPromUaRequestGateForTests(
  options: { minHttpGapMs?: number; cooldownMs?: number } = {},
): void {
  mutex = Promise.resolve();
  lastHttpAt = 0;
  cooldownUntil = 0;
  minHttpGapMs = options.minHttpGapMs ?? defaultMinHttpGapMs();
  cooldownMs = options.cooldownMs ?? defaultCooldownMs();
}

export function notePromUaRateLimited(at: number = nowMs()): void {
  cooldownUntil = Math.max(cooldownUntil, at + cooldownMs);
}

export function getPromUaRequestGateStateForTests(): {
  lastHttpAt: number;
  cooldownUntil: number;
  minHttpGapMs: number;
} {
  return { lastHttpAt, cooldownUntil, minHttpGapMs };
}

async function waitForPromUaHttpSlot(): Promise<void> {
  const now = nowMs();
  const waitGap = Math.max(0, lastHttpAt + minHttpGapMs - now);
  const waitCooldown = Math.max(0, cooldownUntil - now);
  const waitMs = Math.max(waitGap, waitCooldown);
  if (waitMs > 0) {
    await delay(waitMs);
  }
}

/**
 * Process-wide serial gate for Prom.ua HTTP: one request at a time, min gap, 429 cooldown.
 */
export async function runPromUaHttpRequest<T>(fn: () => Promise<T>): Promise<T> {
  let release!: () => void;
  const previous = mutex;
  mutex = new Promise<void>((resolve) => {
    release = resolve;
  });
  await previous;
  try {
    await waitForPromUaHttpSlot();
    return await fn();
  } finally {
    lastHttpAt = nowMs();
    release();
  }
}

export function throwIfPromUaHttpRateLimited(status: number, url?: string): void {
  if (status !== 429) {
    return;
  }
  notePromUaRateLimited();
  throw new PromUaRateLimitedError("Prom.ua HTTP 429", url !== undefined ? { url } : {});
}
