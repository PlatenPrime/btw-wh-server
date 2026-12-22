import { normalizeCompetitorName } from "./excludedCompetitors.js";

/** Prom.ua company site konks that share one Railway egress IP. */
export const PROMUA_COMPANY_SITE_KONKS = ["balun", "dojdevik"] as const;

export type PromUaCompanySiteKonk = (typeof PROMUA_COMPANY_SITE_KONKS)[number];

const PROMUA_COMPANY_SITE_KONK_SET = new Set<string>(PROMUA_COMPANY_SITE_KONKS);

export function isPromUaCompanySiteKonk(konkName: string): boolean {
  return PROMUA_COMPANY_SITE_KONK_SET.has(normalizeCompetitorName(konkName));
}
