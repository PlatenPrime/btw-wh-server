import { isInactiveCompetitor } from "../config/inactiveCompetitors.js";

export const INACTIVE_COMPETITOR_CODE = "INACTIVE_COMPETITOR";

export class InactiveCompetitorError extends Error {
  readonly code = INACTIVE_COMPETITOR_CODE;

  constructor(public readonly konkName: string) {
    super(`Competitor is inactive: ${konkName}`);
    this.name = "InactiveCompetitorError";
  }
}

export function isInactiveCompetitorError(error: unknown): error is InactiveCompetitorError {
  return error instanceof InactiveCompetitorError;
}

export function throwIfInactiveCompetitor(konkName: string): void {
  if (isInactiveCompetitor(konkName)) {
    throw new InactiveCompetitorError(konkName);
  }
}
