import type { CategoryId, EmirateId, ListingStatus, PlateNumber } from '../data/types';
import { matchPattern, normalisePattern, toLatinDigits } from './patterns';
import { analyze, type TraitId } from './identity';

export type SortKey = 'featured' | 'newest' | 'price-asc' | 'price-desc' | 'popular';

export interface Filters {
  q: string;
  emirates: EmirateId[];
  categories: CategoryId[];
  minPrice: number | null;
  maxPrice: number | null;
  statuses: ListingStatus[];
  featuredOnly: boolean;
  digits: number | null;
  code: string;          // exact plate code, e.g. "A" ("" = any)
  pattern: string;       // shape / wildcard pattern, e.g. "AABB", "77??" ("" = any)
  traits: TraitId[];     // number identity traits, e.g. repeated, palindrome
  starts: string;        // number starts with these digits
  ends: string;          // number ends with these digits
  contains: string;      // number contains these digits
  sort: SortKey;
}

export const EMPTY_FILTERS: Filters = {
  q: '', emirates: [], categories: [], minPrice: null, maxPrice: null,
  statuses: [], featuredOnly: false, digits: null, code: '', pattern: '', traits: [], starts: '', ends: '', contains: '', sort: 'featured',
};

/** Normalise user search text: Arabic-Indic digits → Latin, strip spaces/dashes, uppercase. */
export function normaliseQuery(q: string): string {
  return toLatinDigits(q)
    .replace(/[*_؟]/g, '?')
    .replace(/[\s\-.]/g, '')
    .toUpperCase();
}

/** Partial match on number, code+number, or reference (PC-001 / pc001 / 001). */
export function matchesQuery(n: PlateNumber, q: string): boolean {
  const nq = normaliseQuery(q);
  if (!nq) return true;
  // A numeric code (Abu Dhabi, Sharjah) is told apart from the digits by a space or dash: "5 2020", "5-20??".
  const sep = /^(\d{1,2})[\s-]+([0-9?]{1,5})$/.exec(toLatinDigits(q).replace(/[*_؟]/g, '?').trim());
  const code = n.code.toUpperCase();
  if (sep && sep[1] === code && (sep[2].includes('?') ? matchPattern(n.number, sep[2]) : n.number.startsWith(sep[2]))) return true;
  // Wildcards in the main search box: "77??", "1?11", or with a letter code prefix "A77??"
  if (nq.includes('?')) {
    const m = /^([A-Z]{0,3})([0-9?]{1,5})$/.exec(nq);
    if (!m) return false;
    if (m[1] && m[1] !== code) return false;
    return matchPattern(n.number, m[2]);
  }
  // Code + number: partial for letter codes; numeric codes need the whole plate, or "77" would match code 17 + 7117.
  const full = `${code}${n.number}`;
  if (/^\d/.test(code) ? full === nq : full.includes(nq)) return true;
  const ref = n.id.replace('-', '').toUpperCase();
  return n.number.includes(nq) || ref.includes(nq);
}

export function applyFilters(list: PlateNumber[], f: Filters, popularity?: Record<string, number>): PlateNumber[] {
  const out = list.filter((n) => {
    if (!matchesQuery(n, f.q)) return false;
    if (f.emirates.length && !f.emirates.includes(n.emirate)) return false;
    if (f.categories.length && !f.categories.includes(n.category)) return false;
    if (f.statuses.length && !f.statuses.includes(n.status)) return false;
    if (f.featuredOnly && !n.featured) return false;
    if (f.code && n.code.toUpperCase() !== f.code.toUpperCase()) return false;
    if (f.pattern) {
      const p = normalisePattern(f.pattern);
      if (!p || !matchPattern(n.number, p)) return false;
    }
    if (f.traits.length) {
      const tr = analyze(n.number);
      if (!f.traits.every((x) => tr.includes(x))) return false;
    }
    if (f.starts && !n.number.startsWith(f.starts)) return false;
    if (f.ends && !n.number.endsWith(f.ends)) return false;
    if (f.contains && !n.number.includes(f.contains)) return false;
    // A price range only returns listings that show a price.
    if (f.minPrice != null && (n.price == null || n.price < f.minPrice)) return false;
    if (f.maxPrice != null && (n.price == null || n.price > f.maxPrice)) return false;
    if (f.digits != null) {
      if (f.digits >= 5 ? n.number.length < 5 : n.number.length !== f.digits) return false;
    }
    return true;
  });
  return sortNumbers(out, f.sort, popularity);
}

const statusRank: Record<ListingStatus, number> = { available: 0, 'under-negotiation': 1, sold: 2, 'pending-review': 3 };
const digitsOnly = (v: string | null) => toLatinDigits(v ?? '').replace(/\D/g, '').slice(0, 5);

/** Price order with "price on request" always last. */
export function byPrice(a: PlateNumber, b: PlateNumber, dir: 1 | -1 = 1): number {
  if (a.price == null || b.price == null) return Number(a.price == null) - Number(b.price == null);
  return (a.price - b.price) * dir;
}

export function sortNumbers(list: PlateNumber[], sort: SortKey, popularity: Record<string, number> = {}): PlateNumber[] {
  const arr = [...list];
  switch (sort) {
    case 'popular': return arr.sort((a, b) => (popularity[b.id] ?? 0) - (popularity[a.id] ?? 0) || statusRank[a.status] - statusRank[b.status] || b.addedAt.localeCompare(a.addedAt));
    case 'price-asc': return arr.sort((a, b) => byPrice(a, b, 1));
    case 'price-desc': return arr.sort((a, b) => byPrice(a, b, -1));
    case 'newest': return arr.sort((a, b) => b.addedAt.localeCompare(a.addedAt) || a.id.localeCompare(b.id));
    case 'featured':
    default:
      return arr.sort((a, b) =>
        statusRank[a.status] - statusRank[b.status] ||
        Number(b.featured) - Number(a.featured) ||
        b.addedAt.localeCompare(a.addedAt));
  }
}

/* ---------- URL <-> filters (keeps results shareable & back-button friendly) ---------- */

const list = <T extends string>(v: string | null, allowed: readonly T[]): T[] =>
  (v ? v.split(',') : []).filter((x): x is T => (allowed as readonly string[]).includes(x));

const num = (v: string | null): number | null => {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

export function filtersFromParams(
  p: URLSearchParams,
  allowed: { emirates: readonly EmirateId[]; categories: readonly CategoryId[]; statuses: readonly ListingStatus[]; traits: readonly TraitId[] },
): Filters {
  const sort = p.get('sort') as SortKey | null;
  return {
    q: p.get('q') ?? '',
    emirates: list(p.get('emirate'), allowed.emirates),
    categories: list(p.get('category'), allowed.categories),
    statuses: list(p.get('status'), allowed.statuses),
    minPrice: num(p.get('min')),
    maxPrice: num(p.get('max')),
    featuredOnly: p.get('featured') === '1',
    digits: num(p.get('digits')),
    code: (p.get('code') ?? '').replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 3),
    pattern: normalisePattern(p.get('pattern') ?? ''),
    traits: list(p.get('trait'), allowed.traits),
    starts: digitsOnly(p.get('starts')),
    ends: digitsOnly(p.get('ends')),
    contains: digitsOnly(p.get('contains')),
    sort: sort && ['featured', 'newest', 'price-asc', 'price-desc', 'popular'].includes(sort) ? sort : 'featured',
  };
}

export function filtersToParams(f: Filters, base?: URLSearchParams): URLSearchParams {
  const p = new URLSearchParams();
  if (base?.get('lang')) p.set('lang', base.get('lang')!);
  if (f.q) p.set('q', f.q);
  if (f.emirates.length) p.set('emirate', f.emirates.join(','));
  if (f.categories.length) p.set('category', f.categories.join(','));
  if (f.statuses.length) p.set('status', f.statuses.join(','));
  if (f.minPrice != null) p.set('min', String(f.minPrice));
  if (f.maxPrice != null) p.set('max', String(f.maxPrice));
  if (f.featuredOnly) p.set('featured', '1');
  if (f.digits != null) p.set('digits', String(f.digits));
  if (f.code) p.set('code', f.code);
  if (f.pattern) p.set('pattern', f.pattern);
  if (f.traits.length) p.set('trait', f.traits.join(','));
  if (f.starts) p.set('starts', f.starts);
  if (f.ends) p.set('ends', f.ends);
  if (f.contains) p.set('contains', f.contains);
  if (f.sort !== 'featured') p.set('sort', f.sort);
  return p;
}

export function activeFilterCount(f: Filters): number {
  return (f.q ? 1 : 0) + f.emirates.length + f.categories.length + f.statuses.length +
    (f.minPrice != null ? 1 : 0) + (f.maxPrice != null ? 1 : 0) + (f.featuredOnly ? 1 : 0) + (f.digits != null ? 1 : 0) +
    (f.code ? 1 : 0) + (f.pattern ? 1 : 0) + f.traits.length + (f.starts ? 1 : 0) + (f.ends ? 1 : 0) + (f.contains ? 1 : 0);
}

/** Similar numbers: same category first, then same emirate, then closest price. */
export function similarTo(target: PlateNumber, all: PlateNumber[], limit = 4): PlateNumber[] {
  return all
    .filter((n) => n.id !== target.id && n.status !== 'sold')
    .map((n) => ({
      n,
      score: (n.category === target.category ? 3 : 0) + (n.emirate === target.emirate ? 2 : 0) -
        (n.price == null || target.price == null ? 1 : Math.abs(Math.log((n.price + 1) / (target.price + 1)))),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.n);
}
