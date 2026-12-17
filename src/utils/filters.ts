import type { CategoryId, EmirateId, ListingStatus, PlateNumber } from '../data/types';

export type SortKey = 'featured' | 'newest' | 'price-asc' | 'price-desc';

export interface Filters {
  q: string;
  emirates: EmirateId[];
  categories: CategoryId[];
  minPrice: number | null;
  maxPrice: number | null;
  statuses: ListingStatus[];
  featuredOnly: boolean;
  digits: number | null;
  sort: SortKey;
}

export const EMPTY_FILTERS: Filters = {
  q: '', emirates: [], categories: [], minPrice: null, maxPrice: null,
  statuses: [], featuredOnly: false, digits: null, sort: 'featured',
};

/** Normalise user search text: Arabic-Indic digits → Latin, strip spaces/dashes, uppercase. */
export function normaliseQuery(q: string): string {
  return q
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[\s\-_.]/g, '')
    .toUpperCase();
}

/** Partial match on number, code+number, or reference (PC-001 / pc001 / 001). */
export function matchesQuery(n: PlateNumber, q: string): boolean {
  const nq = normaliseQuery(q);
  if (!nq) return true;
  const hay = [n.number, `${n.code}${n.number}`, n.id.replace('-', '').toUpperCase(), n.id.toUpperCase().replace('-', '')];
  return hay.some((h) => h.toUpperCase().includes(nq));
}

export function applyFilters(list: PlateNumber[], f: Filters): PlateNumber[] {
  const out = list.filter((n) => {
    if (!matchesQuery(n, f.q)) return false;
    if (f.emirates.length && !f.emirates.includes(n.emirate)) return false;
    if (f.categories.length && !f.categories.includes(n.category)) return false;
    if (f.statuses.length && !f.statuses.includes(n.status)) return false;
    if (f.featuredOnly && !n.featured) return false;
    if (f.minPrice != null && n.price < f.minPrice) return false;
    if (f.maxPrice != null && n.price > f.maxPrice) return false;
    if (f.digits != null) {
      if (f.digits >= 5 ? n.number.length < 5 : n.number.length !== f.digits) return false;
    }
    return true;
  });
  return sortNumbers(out, f.sort);
}

const statusRank: Record<ListingStatus, number> = { available: 0, 'under-review': 1, reserved: 2, sold: 3 };

export function sortNumbers(list: PlateNumber[], sort: SortKey): PlateNumber[] {
  const arr = [...list];
  switch (sort) {
    case 'price-asc': return arr.sort((a, b) => a.price - b.price);
    case 'price-desc': return arr.sort((a, b) => b.price - a.price);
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
  allowed: { emirates: readonly EmirateId[]; categories: readonly CategoryId[]; statuses: readonly ListingStatus[] },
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
    sort: sort && ['featured', 'newest', 'price-asc', 'price-desc'].includes(sort) ? sort : 'featured',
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
  if (f.sort !== 'featured') p.set('sort', f.sort);
  return p;
}

export function activeFilterCount(f: Filters): number {
  return (f.q ? 1 : 0) + f.emirates.length + f.categories.length + f.statuses.length +
    (f.minPrice != null ? 1 : 0) + (f.maxPrice != null ? 1 : 0) + (f.featuredOnly ? 1 : 0) + (f.digits != null ? 1 : 0);
}

/** Similar numbers: same category first, then same emirate, then closest price. */
export function similarTo(target: PlateNumber, all: PlateNumber[], limit = 4): PlateNumber[] {
  return all
    .filter((n) => n.id !== target.id && n.status !== 'sold')
    .map((n) => ({
      n,
      score: (n.category === target.category ? 3 : 0) + (n.emirate === target.emirate ? 2 : 0) -
        Math.abs(Math.log((n.price + 1) / (target.price + 1))),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.n);
}
