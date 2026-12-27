import { beforeEach, describe, expect, it } from 'vitest';
import { NUMBERS } from '../src/data/catalog';
import { EMIRATES } from '../src/data/catalog';
import { PLATE_TEMPLATES } from '../src/data/plateTemplates';
import { applyFilters, countWith, EMPTY_FILTERS, filtersFromParams, filtersToParams, reconcile, sellerTypeOf } from '../src/utils/filters';
import { codeTypesFor } from '../src/data/plateCodes';
import { plateEnquiry } from '../src/utils/whatsapp';
import { enquiryRef, sendInquiry } from '../src/services/market';
import { getDB } from '../src/services/db';
import { articlePhoto, ARTICLES } from '../src/data/insights';
import { matchScore } from '../src/utils/matching';
import type { WantedRequest } from '../src/data/types';
import en from '../src/i18n/ux-en';
import ar from '../src/i18n/ux-ar';

const leaves = (o: unknown, path = ''): [string, unknown][] => (o && typeof o === 'object' ? Object.entries(o).flatMap(([k, v]) => leaves(v, `${path}.${k}`)) : [[path, o]]);

describe('interface texts', () => {
  it('has the same keys and placeholders in both languages, none empty', () => {
    const a = new Map(leaves(en)); const b = new Map(leaves(ar));
    expect([...b.keys()].sort()).toEqual([...a.keys()].sort());
    const vars = (x: unknown) => (String(x).match(/\{\w+\}/g) ?? []).sort().join();
    for (const [k, v] of a) { expect(String(b.get(k)).trim(), k).not.toBe(''); expect(vars(b.get(k)), k).toBe(vars(v)); }
  });
});

describe('one choice per filter', () => {
  const allowed = { emirates: EMIRATES, categories: ['repeated', 'short'], statuses: ['available', 'sold'], traits: ['short', 'repeated'] } as never;
  it('keeps only the first choice of links that carry several', () => {
    const f = filtersFromParams(new URLSearchParams('emirate=dubai,sharjah&category=repeated,short&status=available,sold&trait=short,repeated&pattern=AABB&code=A&ctype=letter&featured=1&pricing=request&vehicle=bike,car'), allowed);
    expect([f.emirates, f.categories, f.statuses, f.traits].map((x) => x.length)).toEqual([1, 1, 1, 1]);
    expect(f.vehicle).toBe('bike');
    expect([f.pattern, f.codeType]).toEqual(['', null]);
  });
  it('a motorcycle never matches a request for a car plate', () => {
    const bike = NUMBERS.find((n) => n.vehicle === 'bike')!;
    const want = { id: 'w', emirate: bike.emirate, code: '', digits: null, pattern: '', budgetMax: 1e6, status: 'open' } as never as WantedRequest;
    expect(matchScore(bike, want).score).toBe(0);
    expect(matchScore(bike, { ...want, vehicle: 'bike' }).score).toBeGreaterThan(0);
  });
});

describe('emirate → code type → code', () => {
  it('knows which emirates use numbers and which use letters', () => {
    for (const e of EMIRATES) expect(codeTypesFor(e)).toEqual([e === 'abu-dhabi' || e === 'sharjah' ? 'number' : 'letter']);
  });
  it('drops a code that the chosen emirate cannot have, and says which', () => {
    const r = reconcile({ ...EMPTY_FILTERS, emirates: ['dubai'], code: '11' });
    expect(r.filters.code).toBe(''); expect(r.dropped).toContain('11');
    expect(reconcile({ ...EMPTY_FILTERS, emirates: ['abu-dhabi'], code: '11' }).filters.code).toBe('11');
  });
  it('counts match the results of the same choice', () => {
    for (const e of EMIRATES) expect(countWith(NUMBERS, EMPTY_FILTERS, { emirates: [e] })).toBe(applyFilters(NUMBERS, { ...EMPTY_FILTERS, emirates: [e] }).length);
  });
  it('shows one emirate at a time, also from older links that name several', () => {
    const f = filtersFromParams(new URLSearchParams('emirate=dubai,sharjah'), { emirates: EMIRATES, categories: [], statuses: [], traits: [] } as never);
    expect(f.emirates).toEqual(['dubai']);
  });
  it('keeps the new filters in the address', () => {
    const f = { ...EMPTY_FILTERS, codeType: 'letter' as const, pricing: 'request' as const, sellers: ['owner' as const] };
    expect(filtersFromParams(filtersToParams(f, new URLSearchParams()), { emirates: EMIRATES, categories: [], statuses: [], traits: [] } as never)).toMatchObject({ codeType: 'letter', pricing: 'request', sellers: ['owner'] });
  });
  it('never guesses a seller for sample plates', () => { expect(NUMBERS.every((n) => sellerTypeOf(n) === null)).toBe(true); });
});

describe('plate layouts', () => {
  it('leave at least 58% of the width for the digits', () => {
    for (const e of EMIRATES) { const c = PLATE_TEMPLATES[e].cols; expect(c.rail + c.code + c.name, e).toBeLessThanOrEqual(42); }
  });
});

describe('enquiries', () => {
  beforeEach(() => { getDB().inquiries.length = 0; });
  it('writes the reference into the WhatsApp text', () => {
    const id = 'q-abc123def'; const text = plateEnquiry({ lang: 'ar', plate: 'A 7777', emirate: 'دبي', listing: 'PC-001', ref: enquiryRef(id), topics: ['availability'], name: '' });
    expect(text).toContain(enquiryRef(id)); expect(text).toContain('PC-001'); expect(text).toContain('A 7777');
  });
  it('records one enquiry even if WhatsApp is opened twice', () => {
    const data = { name: '', phone: '', message: 'x', channel: 'whatsapp' as const };
    sendInquiry(NUMBERS[0], null, data, 'q-same'); sendInquiry(NUMBERS[0], null, { ...data, message: 'y' }, 'q-same');
    const mine = getDB().inquiries.filter((q) => q.id === 'q-same');
    expect(mine).toHaveLength(1); expect(mine[0].message).toBe('y');
  });
});

it('articles do not repeat a cover photo', () => { expect(new Set(ARTICLES.map((a) => articlePhoto(a.slug))).size).toBe(ARTICLES.length); });
