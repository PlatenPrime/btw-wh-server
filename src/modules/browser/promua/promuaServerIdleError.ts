export const PROMUA_SERVER_IDLE_CODE = "PROMUA_SERVER_IDLE";

export class PromUaServerIdleError extends Error {
  readonly code = PROMUA_SERVER_IDLE_CODE;

  constructor(message = "Prom.ua server network is idle; use client ingest") {
    super(message);
    this.name = "PromUaServerIdleError";
  }
}

export function isPromUaServerIdleError(err: unknown): err is PromUaServerIdleError {
  return err instanceof PromUaServerIdleError;
}
