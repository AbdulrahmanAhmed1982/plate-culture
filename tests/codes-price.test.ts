import { beforeEach, describe, expect, it } from 'vitest';
import { ALL_NUMBERS, EMIRATES, NUMBERS, WANTED } from '../src/data/catalog';
import { codesFor, isRegisteredCode, PLATE_CODES } from '../src/data/plateCodes';
import { ARTICLES } from '../src/data/insights';
import type { PlateNumber, WantedRequest } from '../src/data/types';
import { __EMPTY, __setState, getDB, type User } from '../src/services/db';
import { adminSetListing, allListings, createListing, editListing, sanitizeListing, toggleFavorite, valuate } from '../src/services/market';
import { applyFilters, EMPTY_FILTERS, similarTo } from '../src/utils/filters';
import { formatPrice, formatPriceInline } from '../src/utils/format';
import { matchScore } from '../src/utils/matching';
import { isPlateCode } from '../src/utils/validation';

const mkUser = (id: string, role: User['role']): User => ({
  id, email: `${id}@test.example`, name: id, phone: '', role, passHash: 'x', salt: 'y', active: true,
  createdAt: new Date().toISOString(), verification: 'none',
  prefs: { newMatches: true, priceChanges: true, statusUpdates: true, inquiries: true, offers: true },
});
const admin = mkUser('admin1', 'admin'), seller = mkUser('seller1', 'seller'), buyer = mkUser('buyer1', 'buyer');
const input = { code: 'K', number: '4242', emirate: 'dubai' as const, category: 'pattern' as const, price: 12000 as number | null, negotiable: true, description: '', ownerConfirmed: true };

beforeEach(() => { const d = structuredClone(__EMPTY); d.users = [admin, seller, buyer]; __setState(d); });

describe('plate code registry', () => {
  it('covers every emirate with unique, well-formed codes', () => {
    expect(Object.keys(PLATE_CODES).sort()).toEqual([...EMIRATES].sort());
    for (const e of EMIRATES) {
      expect(PLATE_CODES[e].length).toBeGreaterThan(0);
      expect(new Set(PLATE_CODES[e]).size).toBe(PLATE_CODES[e].length);
      for (const c of PLATE_CODES[e]) expect(c).toMatch(/^([A-Z]{1,2}|[1-9]\d?)$/);
    }
  });
  it('every plate shown on the site has a code its emirate uses', () => {
    for (const n of ALL_NUMBERS) expect(isRegisteredCode(n.code, n.emirate, n.vehicle), `${n.id} ${n.emirate} ${n.code}`).toBe(true);
    for (const w of WANTED) expect(isPlateCode(w.code, w.emirate), w.id).toBe(true);
    for (const a of ARTICLES) expect(isRegisteredCode(a.plate.code, a.plate.emirate), a.slug).toBe(true);
  });
  it('knows the two-letter codes Dubai uses now, and shows plates with them', () => {
    for (const c of ['AA', 'BB', 'CC']) {
      expect(isRegisteredCode(c, 'dubai')).toBe(true);
      expect(ALL_NUMBERS.some((n) => n.emirate === 'dubai' && n.code === c), c).toBe(true);
    }
  });
  it('motorcycles have their own codes: a short list in Dubai, typed freely elsewhere', () => {
    expect(isRegisteredCode('2', 'dubai', 'bike')).toBe(true);
    expect(isRegisteredCode('A', 'dubai', 'bike')).toBe(false);
    expect(isRegisteredCode('9', 'dubai', 'bike')).toBe(false); // delivery motorcycles
    expect(isRegisteredCode('2', 'dubai')).toBe(false);
    expect(isRegisteredCode('7', 'sharjah', 'bike')).toBe(true);
    expect(isRegisteredCode('7-1', 'sharjah', 'bike')).toBe(false);
  });
  it('rejects codes from another emirate', () => {
    expect(isPlateCode('A', 'abu-dhabi')).toBe(false);
    expect(isPlateCode('17', 'dubai')).toBe(false);
    expect(isPlateCode('17', 'abu-dhabi')).toBe(true);
    expect(isPlateCode('', 'dubai')).toBe(true);
    expect(isPlateCode('17', 'any')).toBe(true);
    expect(isPlateCode('ZZZ')).toBe(false);
  });
  it('combines several emirates and lists letters before numbers', () => {
    expect(codesFor('sharjah', 'ajman')).toEqual(['A', 'B', 'C', 'D', 'E', 'H', '1', '2', '3', '4', '5']);
    expect(codesFor()).toContain('EE');
    expect(codesFor()).toContain('50');
  });
  it('listings are checked against the registry, including owner edits', () => {
    expect(sanitizeListing({ ...input, emirate: 'abu-dhabi' })).toBeNull();
    expect(sanitizeListing({ ...input, emirate: 'abu-dhabi', code: '17' })?.code).toBe('17');
    const m = createListing(seller, input)!;
    expect(editListing(seller, m.id, { emirate: 'sharjah' })).toBe(false);
  });
  it('an older listing with an unlisted code can still change its price, not move to another bad code', () => {
    const m = createListing(seller, input)!;
    const d = structuredClone(getDB()); d.listings[0].code = 'QQQ'; __setState(d);
    expect(editListing(seller, m.id, { price: 13000 })).toBe(true);
    expect(editListing(seller, m.id, { code: 'QQ' })).toBe(false);
  });
});

describe('price on request', () => {
  const poa: PlateNumber = { ...NUMBERS[0], id: 'pc-900', price: null };
  const priced: PlateNumber = { ...NUMBERS[0], id: 'pc-901', price: 5000 };
  const req = (x: Partial<WantedRequest>): WantedRequest => ({ id: 'x', displayName: { en: '', ar: '' }, emirate: 'any', code: '', pattern: '', budgetMin: null, budgetMax: null, description: { en: '', ar: '' }, preferredContact: 'whatsapp', createdAt: '2026-12-01', status: 'open', ...x });

  it('is written in words, never as a number', () => {
    expect(formatPrice(null, 'ar')).toBe('السعر عند الطلب');
    expect(formatPrice(null, 'en')).toBe('Price on request');
    expect(formatPriceInline(null, 'en')).toBe('on request');
  });
  it('is left out of price ranges and sorts last in both directions', () => {
    const ids = (x: object) => applyFilters([poa, priced], { ...EMPTY_FILTERS, ...x }).map((n) => n.id);
    expect(ids({ minPrice: 1 })).toEqual(['pc-901']);
    expect(ids({ maxPrice: 999999 })).toEqual(['pc-901']);
    expect(ids({ sort: 'price-asc' })).toEqual(['pc-901', 'pc-900']);
    expect(ids({ sort: 'price-desc' })).toEqual(['pc-901', 'pc-900']);
    expect(similarTo(poa, NUMBERS).length).toBe(4);
  });
  it('matches a request without claiming it fits the budget', () => {
    const r = matchScore(poa, req({ budgetMax: 1000 }));
    expect(r.ok).toBe(true);
    expect(r.reasons).toContain('priceOnRequest');
    expect(r.reasons).not.toContain('budget');
  });
  it('never feeds the valuation', () => {
    const v = valuate([poa, priced], 'dubai', 'B', '9999');
    expect(v.comparables.map((n) => n.id)).toEqual(['pc-901']);
    expect(valuate([poa], 'dubai', 'B', '9999').confidence).toBe('none');
  });
  it('can be set and changed by the owner and the admin; blank or zero is still an error', () => {
    const m = createListing(seller, { ...input, price: null })!;
    expect(m.price).toBeNull();
    expect(sanitizeListing({ ...input, price: 0 })).toBeNull();
    expect(sanitizeListing({ ...input, price: Number.NaN })).toBeNull();
    toggleFavorite(buyer.id, m.id);
    expect(editListing(seller, m.id, { price: 20000 })).toBe(true);
    expect(editListing(seller, m.id, { price: null })).toBe(true);
    expect(getDB().notifications.find((x) => x.type === 'price' && x.body.en.includes('on request'))).toBeTruthy();
    adminSetListing(admin, 'pc-001', { price: null });
    expect(allListings(getDB()).find((n) => n.id === 'pc-001')!.price).toBeNull();
  });
});
