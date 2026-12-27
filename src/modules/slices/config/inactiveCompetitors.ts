import { normalizeCompetitorName } from "./excludedCompetitors.js";

/**
 * Полная заморозка конкурента: никаких срезов, компенсации, ingest, fill,
 * invalid/hole-fill и мутаций истории. Остаётся только чтение уже записанных данных.
 */
export const inactiveCompetitors = ["balun", "dojdevik"] as const;

const INACTIVE_COMPETITOR_SET = new Set<string>(
  inactiveCompetitors.map((name) => normalizeCompetitorName(name)),
);

export function isInactiveCompetitor(konkName: string): boolean {
  return INACTIVE_COMPETITOR_SET.has(normalizeCompetitorName(konkName));
}

export function getInactiveCompetitorNames(): string[] {
  return [...INACTIVE_COMPETITOR_SET];
}
