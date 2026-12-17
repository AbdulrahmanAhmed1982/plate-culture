import { describe, expect, it } from 'vitest';
import raw from '../src/data/numbers.json';
import type { PlateNumber } from '../src/data/types';
import { applyFilters, EMPTY_FILTERS, filtersFromParams, filtersToParams, matchesQuery, similarTo } from '../src/utils/filters';
import { isUaeMobile, isPlateNumber, isPlateCode, isPositivePrice, isEmail } from '../src/utils/validation';
import { enquiryMessage } from '../src/utils/whatsapp';
import en from '../src/i18n/en';
import ar from '../src/i18n/ar';

const N = raw.numbers as PlateNumber[];
const EMIRATES = ['dubai', 'abu-dhabi', 'sharjah', 'ajman', 'ras-al-khaimah', 'fujairah', 'umm-al-quwain'] as const;
const CATS = ['repeated', 'short', 'pattern', 'classic', 'personal', 'smart-deal'] as const;
const STATUSES = ['available', 'under-review', 'reserved', 'sold'] as const;
const ALLOWED = { emirates: EMIRATES, categories: CATS, statuses: STATUSES };

describe('demo data', () => {
  it('has 20 unique numbers covering all 7 emirates and 6 categories', () => {
    expect(N).toHaveLength(20);
    expect(new Set(N.map((n) => n.id)).size).toBe(20);
    expect(new Set(N.map((n) => n.emirate))).toEqual(new Set(EMIRATES));
    expect(new Set(N.map((n) => n.category))).toEqual(new Set(CATS));
  });
  it('matches the specified first eight records', () => {
    const want = [['pc-001', 'A', '7777', 'dubai', 'repeated', 48000], ['pc-002', 'B', '2020', 'abu-dhabi', 'pattern', 12500],
      ['pc-003', 'S', '888', 'sharjah', 'repeated', 39000], ['pc-004', 'D', '13579', 'dubai', 'pattern', 9500],
      ['pc-005', 'AA', '5050', 'ajman', 'pattern', 16000], ['pc-006', 'R', '91', 'ras-al-khaimah', 'short', 72000],
      ['pc-007', 'F', '2468', 'fujairah', 'pattern', 11000], ['pc-008', 'U', '3333', 'umm-al-quwain', 'repeated', 27000]] as const;
    for (const [id, code, number, emirate, category, price] of want) {
      expect(N.find((n) => n.id === id)).toMatchObject({ code, number, emirate, category, price });
    }
  });
  it('every record is valid', () => {
    for (const n of N) {
      expect(n.id).toMatch(/^pc-\d{3}$/);
      expect(n.number).toMatch(/^\d{1,5}$/);
      expect(STATUSES).toContain(n.status);
      expect(n.description.ar.length).toBeGreaterThan(10);
      expect(n.description.en.length).toBeGreaterThan(10);
      expect(Number.isNaN(Date.parse(n.updatedAt))).toBe(false);
    }
  });
});

describe('search & filters', () => {
  const f = (p: Partial<typeof EMPTY_FILTERS>) => applyFilters(N, { ...EMPTY_FILTERS, ...p });
  it('exact and partial number search', () => {
    expect(f({ q: '7777' }).map((n) => n.id)).toEqual(['pc-001']);
    expect(f({ q: '77' }).map((n) => n.id).sort()).toEqual(['pc-001', 'pc-014', 'pc-018']);
  });
  it('searches by code+number, reference and Arabic-Indic digits', () => {
    expect(matchesQuery(N[0], 'A 7777')).toBe(true);
    expect(f({ q: 'PC-006' }).map((n) => n.id)).toEqual(['pc-006']);
    expect(f({ q: '٧٧٧٧' }).map((n) => n.id)).toEqual(['pc-001']);
  });
  it('filters by emirate, category, price, status, featured, digits', () => {
    expect(f({ emirates: ['dubai'] }).every((n) => n.emirate === 'dubai')).toBe(true);
    expect(f({ emirates: ['dubai'] })).toHaveLength(5);
    expect(f({ categories: ['short'] })).toHaveLength(3);
    expect(f({ minPrice: 30000, maxPrice: 60000 }).every((n) => n.price >= 30000 && n.price <= 60000)).toBe(true);
    expect(f({ statuses: ['sold'] }).map((n) => n.id)).toEqual(['pc-019']);
    expect(f({ featuredOnly: true }).every((n) => n.featured)).toBe(true);
    expect(f({ digits: 2 }).every((n) => n.number.length === 2)).toBe(true);
    expect(f({ digits: 5 }).every((n) => n.number.length >= 5)).toBe(true);
    expect(f({ emirates: ['ajman'], categories: ['short'] })).toHaveLength(0);
  });
  it('sorts by price both ways and newest', () => {
    const asc = f({ sort: 'price-asc' }).map((n) => n.price);
    expect(asc).toEqual([...asc].sort((a, b) => a - b));
    const desc = f({ sort: 'price-desc' }).map((n) => n.price);
    expect(desc).toEqual([...desc].sort((a, b) => b - a));
    expect(f({ sort: 'newest' })[0].id).toBe('pc-020');
  });
  it('round-trips through URL params and ignores junk', () => {
    const filters = { ...EMPTY_FILTERS, q: '77', emirates: ['dubai' as const], minPrice: 1000, sort: 'price-desc' as const };
    expect(filtersFromParams(filtersToParams(filters), ALLOWED)).toEqual(filters);
    expect(filtersFromParams(new URLSearchParams('emirate=mars&min=-5&sort=zzz'), ALLOWED)).toEqual(EMPTY_FILTERS);
  });
  it('similar numbers exclude itself and sold numbers', () => {
    const s = similarTo(N[0], N, 4);
    expect(s).toHaveLength(4);
    expect(s.find((n) => n.id === 'pc-001' || n.status === 'sold')).toBeUndefined();
  });
});

describe('validation', () => {
  it('UAE mobile', () => {
    for (const ok of ['0501234567', '050 123 4567', '+971501234567', '00971 50 123 4567', '٠٥٠١٢٣٤٥٦٧']) expect(isUaeMobile(ok)).toBe(true);
    for (const bad of ['', '12345', '0401234567', '+97150123', 'abc']) expect(isUaeMobile(bad)).toBe(false);
  });
  it('plate fields, price, email', () => {
    expect(isPlateNumber('7')).toBe(true); expect(isPlateNumber('123456')).toBe(false); expect(isPlateNumber('12a')).toBe(false);
    expect(isPlateCode('')).toBe(true); expect(isPlateCode('AA')).toBe(true); expect(isPlateCode('12')).toBe(true); expect(isPlateCode('ABCD')).toBe(false);
    expect(isPositivePrice('25,000')).toBe(true); expect(isPositivePrice('50')).toBe(false);
    expect(isEmail('a@b.co')).toBe(true); expect(isEmail('a@b')).toBe(false);
  });
});

describe('whatsapp & translations', () => {
  it('enquiry message uses the required wording', () => {
    expect(enquiryMessage('A 7777')).toBe('Hello, I am interested in plate number A 7777 listed on Plate Culture. Please share more details about its availability and asking price.');
  });
  it('Arabic and English dictionaries have identical keys', () => {
    const keys = (o: unknown, p = ''): string[] => (typeof o === 'object' && o !== null
      ? Object.entries(o).flatMap(([k, v]) => keys(v, `${p}.${k}`)) : [p]);
    expect(keys(ar).sort()).toEqual(keys(en).sort());
  });
});
