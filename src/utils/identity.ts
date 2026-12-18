/** "Number Identity": describes the character of a plate number. Never estimates market value. */

export type TraitId =
  | 'repeated' | 'palindrome' | 'sequential' | 'stepped' | 'double' | 'short' | 'round' | 'year' | 'unique';

export const TRAITS: TraitId[] = ['repeated', 'palindrome', 'sequential', 'stepped', 'double', 'short', 'round', 'year', 'unique'];
/** Traits offered as search filters (unique is a fallback, not a search intent). */
export const SEARCH_TRAITS: TraitId[] = ['repeated', 'palindrome', 'sequential', 'stepped', 'double', 'short', 'round', 'year'];

const allSame = (s: string) => s.length > 1 && /^(\d)\1+$/.test(s);
const steps = (s: string) => [...s].slice(1).map((d, i) => Number(d) - Number(s[i]));
const constStep = (s: string, k: number) => s.length >= 3 && steps(s).every((x) => x === k);

export function analyze(raw: string): TraitId[] {
  const n = raw.replace(/\D/g, '');
  if (!n) return [];
  const t: TraitId[] = [];
  const repeated = allSame(n);
  if (repeated) t.push('repeated');
  if (!repeated && n.length >= 3 && [...n].reverse().join('') === n) t.push('palindrome');
  if (constStep(n, 1) || constStep(n, -1)) t.push('sequential');
  else if (constStep(n, 2) || constStep(n, -2)) t.push('stepped');
  if (!repeated && n.length >= 4) {
    const alternating = /^(\d)(\d)(?:\1\2)+\1?$/.test(n) && n[0] !== n[1];
    const pairs = n.length % 2 === 0 && /^(?:(\d)\1)+$/.test(n) && new Set(n).size > 1;
    const halves = n.length % 2 === 0 && n.slice(0, n.length / 2) === n.slice(n.length / 2);
    if (alternating || pairs || halves) t.push('double');
  }
  if (n.length <= 3) t.push('short');
  if (n.length >= 2 && /^[1-9]0+$/.test(n)) t.push('round');
  if (n.length === 4 && /^(19|20)\d\d$/.test(n)) t.push('year');
  if (!t.length || (t.length === 1 && t[0] === 'short' && new Set(n).size === n.length && n.length > 1)) t.push('unique');
  return t;
}

export const hasTrait = (n: string, trait: TraitId) => analyze(n).includes(trait);
