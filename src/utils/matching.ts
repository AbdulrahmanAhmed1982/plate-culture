import type { PlateNumber, WantedRequest } from '../data/types';
import { matchPattern, normalisePattern } from './patterns';

export type MatchReason = 'emirate' | 'anyEmirate' | 'code' | 'pattern' | 'budget' | 'budgetNear';

export interface MatchResult { ok: boolean; score: number; reasons: MatchReason[] }

/** How far above the buyer's maximum a listing may be and still be suggested ("slightly above budget"). */
export const NEAR_BUDGET = 0.15;

/**
 * Compare one listing with one request. Hard rules: emirate (if specified), code (if specified),
 * pattern (if specified), budget (max + 15%). Sold / unpublished listings never match.
 */
export function matchScore(n: PlateNumber, w: WantedRequest): MatchResult {
  const no: MatchResult = { ok: false, score: 0, reasons: [] };
  if (n.status === 'sold' || n.status === 'pending-review' || w.status === 'fulfilled') return no;
  const reasons: MatchReason[] = [];
  let score = 0;

  if (w.emirate !== 'any') {
    if (w.emirate !== n.emirate) return no;
    reasons.push('emirate'); score += 3;
  } else { reasons.push('anyEmirate'); }

  if (w.code.trim()) {
    if (w.code.trim().toUpperCase() !== n.code.toUpperCase()) return no;
    reasons.push('code'); score += 3;
  }

  const p = normalisePattern(w.pattern);
  if (w.pattern.trim()) {
    if (!p || !matchPattern(n.number, p)) return no;
    reasons.push('pattern'); score += 4;
  }

  if (w.budgetMax != null && n.price > w.budgetMax) {
    if (n.price > w.budgetMax * (1 + NEAR_BUDGET)) return no;
    reasons.push('budgetNear'); score += 1;
  } else if (w.budgetMin == null || n.price >= w.budgetMin * 0.5) {
    reasons.push('budget'); score += 2;
  } else {
    reasons.push('budget'); score += 1;
  }
  if (n.status === 'available') score += 0.5;
  return { ok: true, score, reasons };
}

export function listingsFor(w: WantedRequest, list: PlateNumber[]) {
  return list.map((n) => ({ n, m: matchScore(n, w) })).filter((x) => x.m.ok).sort((a, b) => b.m.score - a.m.score || a.n.price - b.n.price);
}

export function requestsFor(n: PlateNumber, list: WantedRequest[]) {
  return list.map((w) => ({ w, m: matchScore(n, w) })).filter((x) => x.m.ok).sort((a, b) => b.m.score - a.m.score);
}
