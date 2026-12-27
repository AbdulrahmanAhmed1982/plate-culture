import { describe, expect, it } from 'vitest';
import raw from '../src/data/numbers.json';
import type { PlateNumber, WantedRequest } from '../src/data/types';
import { NUMBERS, WANTED, ALL_NUMBERS } from '../src/data/catalog';
import { matchPattern, normalisePattern } from '../src/utils/patterns';
import { analyze, SEARCH_TRAITS } from '../src/utils/identity';
import { matchScore, listingsFor, requestsFor } from '../src/utils/matching';
import { applyFilters, EMPTY_FILTERS, filtersFromParams, filtersToParams, matchesQuery, similarTo } from '../src/utils/filters';
import { isUaeMobile, isPlateNumber, isPlateCode, isPositivePrice, isEmail } from '../src/utils/validation';
import { enquiryMessage } from '../src/utils/whatsapp';
import en from '../src/i18n/en';
import ar from '../src/i18n/ar';

const RAW = raw.numbers as PlateNumber[];
const N = NUMBERS;
const EMIRATES = ['dubai', 'abu-dhabi', 'sharjah', 'ajman', 'ras-al-khaimah', 'fujairah', 'umm-al-quwain'] as const;
const CATS = ['repeated', 'short', 'pattern', 'classic', 'personal', 'smart-deal'] as const;
const STATUSES = ['available', 'under-negotiation', 'sold', 'pending-review'] as const;
const ALLOWED = { emirates: EMIRATES, categories: CATS, statuses: STATUSES, traits: SEARCH_TRAITS };

describe('demo data', () => {
  it('has unique records; pending-review / no-consent records are never public', () => {
    expect(RAW).toHaveLength(30);
    expect(ALL_NUMBERS).toHaveLength(30);
    expect(new Set(RAW.map((n) => n.id)).size).toBe(30);
    expect(N).toHaveLength(29);
    expect(N.find((n) => n.id === 'pc-023')).toBeUndefined();
    expect(N.every((n) => n.status !== 'pending-review' && n.ownerConsent)).toBe(true);
  });
  it('no listing claims to be verified (no real verification has been done)', () => {
    expect(RAW.every((n) => n.verified === false)).toBe(true);
  });
  it('covers all 7 emirates and 6 categories', () => {
    expect(new Set(N.map((n) => n.emirate))).toEqual(new Set(EMIRATES));
    expect(new Set(N.map((n) => n.category))).toEqual(new Set(CATS));
  });
  it('matches the specified first eight records', () => {
    const want = [['pc-001', 'A', '7777', 'dubai', 'repeated', 48000], ['pc-002', '5', '2020', 'abu-dhabi', 'pattern', 12500],
      ['pc-003', '3', '888', 'sharjah', 'repeated', 39000], ['pc-004', 'D', '13579', 'dubai', 'pattern', 9500],
      ['pc-005', 'B', '5050', 'ajman', 'pattern', 16000], ['pc-006', 'K', '91', 'ras-al-khaimah', 'short', 72000],
      ['pc-007', 'F', '2468', 'fujairah', 'pattern', 11000], ['pc-008', 'X', '3333', 'umm-al-quwain', 'repeated', 27000]] as const;
    for (const [id, code, number, emirate, category, price] of want) {
      expect(N.find((n) => n.id === id)).toMatchObject({ code, number, emirate, category, price });
    }
  });
  it('every record is valid', () => {
    for (const n of RAW) {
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
    expect(f({ emirates: ['dubai'] })).toHaveLength(12);
    expect(f({ emirates: ['dubai'], vehicle: 'car' })).toHaveLength(8);
    expect(f({ vehicle: 'bike' }).map((n) => n.id)).toEqual(['pc-027', 'pc-028', 'pc-029', 'pc-030']);
    expect(f({ categories: ['short'] })).toHaveLength(3);
    expect(f({ minPrice: 30000, maxPrice: 60000 }).every((n) => n.price! >= 30000 && n.price! <= 60000)).toBe(true);
    expect(f({ statuses: ['sold'] }).map((n) => n.id)).toEqual(['pc-019']);
    expect(f({ featuredOnly: true }).every((n) => n.featured)).toBe(true);
    expect(f({ digits: 2 }).every((n) => n.number.length === 2)).toBe(true);
    expect(f({ digits: 5 }).every((n) => n.number.length >= 5)).toBe(true);
    expect(f({ emirates: ['ajman'], categories: ['short'] })).toHaveLength(0);
  });
  it('sorts by price both ways and newest', () => {
    const asc = f({ sort: 'price-asc' }).map((n) => n.price ?? Infinity);
    expect(asc).toEqual([...asc].sort((a, b) => a - b));
    const desc = f({ sort: 'price-desc' }).map((n) => n.price ?? -Infinity);
    expect(desc).toEqual([...desc].sort((a, b) => b - a));
    expect(f({ sort: 'newest' })[0].addedAt).toBe('2026-12-27');
  });
  it('round-trips through URL params and ignores junk', () => {
    const filters = { ...EMPTY_FILTERS, q: '77', emirates: ['dubai' as const], minPrice: 1000, sort: 'price-desc' as const, code: 'A', traits: ['repeated' as const], vehicle: 'car' as const };
    expect(filtersFromParams(filtersToParams(filters), ALLOWED)).toEqual(filters);
    expect(filtersFromParams(new URLSearchParams('emirate=mars&min=-5&sort=zzz&trait=gold&pattern=%25%25'), ALLOWED)).toEqual(EMPTY_FILTERS);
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

describe('smart search: patterns', () => {
  const f = (p: Partial<typeof EMPTY_FILTERS>) => applyFilters(N, { ...EMPTY_FILTERS, ...p }).map((n) => n.id).sort();
  it('normalises user input', () => {
    expect(normalisePattern(' 77** ')).toBe('77??');
    expect(normalisePattern('aabb')).toBe('AABB');
    expect(normalisePattern('٧٧__')).toBe('77??');
    expect(normalisePattern('123456')).toBe('');
    expect(normalisePattern('7#7')).toBe('');
  });
  it('wildcards and shape letters', () => {
    expect(matchPattern('7788', '77??')).toBe(true);
    expect(matchPattern('777', '77??')).toBe(false);
    expect(matchPattern('1511', '1?11')).toBe(true);
    expect(matchPattern('1122', 'AABB')).toBe(true);
    expect(matchPattern('1111', 'AABB')).toBe(false); // different letters = different digits
    expect(matchPattern('1221', 'ABBA')).toBe(true);
    expect(matchPattern('123', 'XYZ')).toBe(true);
    expect(matchPattern('121', 'XYZ')).toBe(false);
  });
  it('wildcards in the main search box (with optional code prefix)', () => {
    expect(f({ q: '77??' })).toEqual(['pc-001']);
    expect(f({ q: '7??7' })).toEqual(['pc-001', 'pc-022']);
    expect(f({ q: 'A7??7' })).toEqual(['pc-001']);
    // numeric codes need a separator, otherwise the digits are read as part of the number
    expect(f({ q: '17 7??7' })).toEqual(['pc-022']);
    expect(f({ q: '17-71' })).toEqual(['pc-022']);
    expect(f({ q: '177117' })).toEqual(['pc-022']);
    expect(f({ q: '1?11' })).toEqual([]);
  });
  it('pattern, code and trait filters', () => {
    expect(f({ pattern: 'ABAB' })).toEqual(['pc-002', 'pc-005', 'pc-028']);
    expect(f({ pattern: 'ABBA' })).toEqual(['pc-022', 'pc-025']);
    expect(f({ pattern: 'AAAA' })).toEqual(['pc-001', 'pc-008', 'pc-029']);
    expect(f({ code: 'a' })).toEqual(['pc-001', 'pc-012']);
    expect(f({ traits: ['sequential'] })).toEqual(['pc-021']);
    expect(f({ traits: ['palindrome'] })).toEqual(['pc-011', 'pc-017', 'pc-022', 'pc-024', 'pc-025', 'pc-026', 'pc-030']);
    expect(f({ traits: ['repeated'] })).toEqual(['pc-001', 'pc-003', 'pc-008', 'pc-009', 'pc-012', 'pc-014', 'pc-016', 'pc-029']);
  });
});

describe('number identity', () => {
  it('detects traits', () => {
    expect(analyze('7777')).toEqual(['repeated']);
    expect(analyze('1221')).toEqual(['palindrome']);
    expect(analyze('1234')).toEqual(['sequential']);
    expect(analyze('4321')).toEqual(['sequential']);
    expect(analyze('2468')).toEqual(['stepped']);
    expect(analyze('2020')).toEqual(['double', 'year']);
    expect(analyze('1122')).toEqual(['double']);
    expect(analyze('12121')).toContain('double');
    expect(analyze('12121')).toContain('palindrome');
    expect(analyze('1000')).toEqual(['round']);
    expect(analyze('91')).toEqual(['short', 'unique']);
    expect(analyze('888')).toEqual(['repeated', 'short']);
    expect(analyze('40877')).toEqual(['unique']);
  });
});

describe('smart matching', () => {
  const req = (p: Partial<WantedRequest>): WantedRequest => ({ id: 'x', displayName: { en: '', ar: '' }, emirate: 'any', code: '', pattern: '', budgetMin: null, budgetMax: null, description: { en: '', ar: '' }, preferredContact: 'whatsapp', createdAt: '2026-12-01', status: 'open', ...p });
  const byId = (id: string) => N.find((n) => n.id === id)!;
  it('requires emirate, code and pattern when specified and explains why', () => {
    const r = req({ emirate: 'dubai', pattern: 'AAAA', budgetMax: 50000 });
    expect(matchScore(byId('pc-001'), r)).toMatchObject({ ok: true, reasons: ['emirate', 'pattern', 'budget'] });
    expect(matchScore(byId('pc-008'), r).ok).toBe(false); // other emirate
    expect(matchScore(byId('pc-016'), r).ok).toBe(false); // 5 digits
    expect(matchScore(byId('pc-001'), req({ code: 'B' })).ok).toBe(false);
  });
  it('allows up to 15% above budget, never more, and never sold listings', () => {
    expect(matchScore(byId('pc-001'), req({ budgetMax: 43000 })).reasons).toContain('budgetNear');
    expect(matchScore(byId('pc-001'), req({ budgetMax: 40000 })).ok).toBe(false);
    expect(matchScore(byId('pc-019'), req({})).ok).toBe(false);
  });
  it('works both ways on the sample data', () => {
    expect(WANTED).toHaveLength(8);
    expect(WANTED.every((w) => w.sample)).toBe(true);
    expect(listingsFor(WANTED.find((w) => w.id === 'wr-001')!, N).map((x) => x.n.id)).toEqual(['pc-001']);
    expect(requestsFor(byId('pc-001'), WANTED).map((x) => x.w.id)).toContain('wr-001');
  });
});
