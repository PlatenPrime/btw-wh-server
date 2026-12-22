export const PROMUA_RATE_LIMITED_CODE = "PROMUA_RATE_LIMITED";

export class PromUaRateLimitedError extends Error {
  readonly code = PROMUA_RATE_LIMITED_CODE;
  readonly httpStatus = 429;
  readonly url?: string;

  constructor(message = "Prom.ua rate limited", args: { url?: string; cause?: unknown } = {}) {
    super(message, args.cause !== undefined ? { cause: args.cause } : undefined);
    this.name = "PromUaRateLimitedError";
    if (args.url !== undefined) {
      this.url = args.url;
    }
  }
}

export function isPromUaRateLimitedError(err: unknown): err is PromUaRateLimitedError {
  if (err instanceof PromUaRateLimitedError) {
    return true;
  }
  return Boolean(
    err && typeof err === "object" && (err as { code?: string }).code === PROMUA_RATE_LIMITED_CODE,
  );
}
