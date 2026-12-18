/**
 * Plate pattern language (used by Smart Search, Wanted requests and Smart Matching).
 *
 *   7        an exact digit
 *   ? * _    any single digit
 *   A–Z      a "shape" variable: the same letter = the same digit, different letters = different digits
 *
 * Examples: 77??  → 7700…7799 · 1?11 → 1011…1911 · AABB → 1122, 7788 · ABBA → 1221 · XYZ → any 3 different digits
 */

const ARABIC = /[\u0660-\u0669]/g;
const PERSIAN = /[\u06F0-\u06F9]/g;

export function toLatinDigits(s: string): string {
  return s
    .replace(ARABIC, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(PERSIAN, (d) => String(d.charCodeAt(0) - 0x06f0));
}

/** Normalise a pattern typed by a user. Returns "" if it contains anything we do not understand. */
export function normalisePattern(input: string): string {
  const s = toLatinDigits(input).toUpperCase().replace(/[\s\-.]/g, '').replace(/[*_؟]/g, '?');
  return /^[0-9?A-Z]{1,5}$/.test(s) ? s : '';
}

/** A pattern has at least one wildcard or shape letter (otherwise it is just a number). */
export const isPattern = (p: string) => /[?A-Z]/.test(p);

/** Does a plate number match a (normalised) pattern? Length must be equal. */
export function matchPattern(number: string, pattern: string): boolean {
  if (!pattern) return true;
  if (number.length !== pattern.length) return false;
  const vars = new Map<string, string>();
  for (let i = 0; i < pattern.length; i++) {
    const p = pattern[i];
    const d = number[i];
    if (p === '?') continue;
    if (p >= '0' && p <= '9') { if (p !== d) return false; continue; }
    const bound = vars.get(p);
    if (bound === undefined) vars.set(p, d);
    else if (bound !== d) return false;
  }
  // different letters must stand for different digits
  const seen = new Set<string>();
  for (const v of vars.values()) { if (seen.has(v)) return false; seen.add(v); }
  return true;
}

/** Ready-made shapes offered as one-tap chips. */
export const PATTERN_PRESETS = ['AAAA', 'AAA', 'ABAB', 'AABB', 'ABBA', 'AAAB', 'ABBB', 'ABCBA'] as const;
