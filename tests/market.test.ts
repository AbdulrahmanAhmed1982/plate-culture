import { beforeEach, describe, expect, it } from 'vitest';
import { __EMPTY, __setState, getDB, clean, type User } from '../src/services/db';
import {
  adminSetListing, allListings, createListing, editListing, findListing, makeOffer, publicListings, saveSearch,
  toggleCompare, toggleFavorite, valuate, sanitizeListing, adminSetUser, respondOffer, COMPARE_MAX,
} from '../src/services/market';
import { can, isEmailAddr, strongPassword } from '../src/services/auth';
import { applyFilters, EMPTY_FILTERS, filtersFromParams, filtersToParams, activeFilterCount } from '../src/utils/filters';
import { SEARCH_TRAITS } from '../src/utils/identity';
import proEn from '../src/i18n/pro-en';
import proAr from '../src/i18n/pro-ar';
import { ARTICLES } from '../src/data/insights';

const mkUser = (id: string, role: User['role']): User => ({
  id, email: `${id}@test.example`, name: id, phone: '', role, passHash: 'x', salt: 'y', active: true,
  createdAt: new Date().toISOString(), verification: 'none',
  prefs: { newMatches: true, priceChanges: true, statusUpdates: true, inquiries: true, offers: true },
});
const admin = mkUser('admin1', 'admin');
const seller = mkUser('seller1', 'seller');
const buyer = mkUser('buyer1', 'buyer');
const input = { code: 'k', number: '4242', emirate: 'dubai' as const, category: 'pattern' as const, price: 12000, negotiable: true, description: 'Test <b>plate</b>', ownerConfirmed: true };

beforeEach(() => {
  const d = structuredClone(__EMPTY);
  d.users = [admin, seller, buyer];
  __setState(d);
});

describe('roles & permissions', () => {
  it('only sellers, dealers and admins can sell; only admins administer', () => {
    expect(can.sell(buyer)).toBe(false);
    expect(can.sell(seller)).toBe(true);
    expect(can.bulk(seller)).toBe(false);
    expect(can.bulk(mkUser('d', 'dealer'))).toBe(true);
    expect(can.admin(seller)).toBe(false);
    expect(can.admin(admin)).toBe(true);
    expect(can.sell(null)).toBe(false);
  });
  it('buyers cannot create listings', () => {
    expect(createListing(buyer, input)).toBeNull();
  });
  it('only the owner or an admin can edit a listing', () => {
    const m = createListing(seller, input)!;
    expect(editListing(buyer, m.id, { price: 1 })).toBe(false);
    expect(editListing(seller, m.id, { price: 15000 })).toBe(true);
    expect(can.editListing(buyer, seller.id)).toBe(false);
    expect(can.editListing(admin, seller.id)).toBe(true);
  });
  it('an admin cannot change their own role or deactivate themselves', () => {
    adminSetUser(admin, admin.id, { active: false, role: 'buyer' });
    const me = getDB().users.find((u) => u.id === admin.id)!;
    expect(me.active).toBe(true);
    expect(me.role).toBe('admin');
  });
  it('validates email and password strength', () => {
    expect(isEmailAddr('a@b.co')).toBe(true);
    expect(isEmailAddr('nope')).toBe(false);
    expect(strongPassword('short1')).toBe(false);
    expect(strongPassword('longenough')).toBe(false);
    expect(strongPassword('longenough1')).toBe(true);
  });
});

describe('listing lifecycle', () => {
  it('new listings are sanitised, pending review and hidden from the public', () => {
    const m = createListing(seller, input)!;
    expect(m.code).toBe('K');
    expect(m.description).not.toContain('<');
    expect(m.status).toBe('pending-review');
    expect(publicListings(getDB()).some((n) => n.id === m.id)).toBe(false);
    expect(findListing(getDB(), m.id, null)).toBeUndefined();
    expect(findListing(getDB(), m.id, seller)?.id).toBe(m.id);
    expect(findListing(getDB(), m.id, admin)?.id).toBe(m.id);
    // admins are notified
    expect(getDB().notifications.some((x) => x.userId === admin.id)).toBe(true);
  });
  it('rejects invalid input', () => {
    expect(sanitizeListing({ ...input, number: '123456' })).toBeNull();
    expect(sanitizeListing({ ...input, code: '' })).toBeNull();
    expect(sanitizeListing({ ...input, price: 10 })).toBeNull();
    expect(createListing(seller, { ...input, ownerConfirmed: false })).toBeNull();
  });
  it('admin approval publishes and notifies the owner; non-admins cannot approve', () => {
    const m = createListing(seller, input)!;
    adminSetListing(seller, m.id, { status: 'available' });
    expect(publicListings(getDB()).some((n) => n.id === m.id)).toBe(false);
    adminSetListing(admin, m.id, { status: 'available' });
    expect(publicListings(getDB()).some((n) => n.id === m.id)).toBe(true);
    expect(getDB().notifications.some((x) => x.userId === seller.id && x.type === 'status')).toBe(true);
  });
  it('suspension hides a listing again', () => {
    const m = createListing(seller, input)!;
    adminSetListing(admin, m.id, { status: 'available' });
    adminSetListing(admin, m.id, { status: 'suspended' });
    expect(publicListings(getDB()).some((n) => n.id === m.id)).toBe(false);
  });
  it('sold price is only shown when disclosed', () => {
    const m = createListing(seller, input)!;
    adminSetListing(admin, m.id, { status: 'sold', soldPrice: 11000, soldPriceDisclosed: false });
    const n = allListings(getDB()).find((x) => x.id === m.id)!;
    expect(n.soldPriceDisclosed).toBeFalsy();
  });
  it('a price change notifies users who saved the plate', () => {
    const m = createListing(seller, input)!;
    adminSetListing(admin, m.id, { status: 'available' });
    toggleFavorite(buyer.id, m.id);
    editListing(seller, m.id, { price: 9000 });
    expect(getDB().notifications.some((x) => x.userId === buyer.id && x.type === 'price')).toBe(true);
  });
  it('saved searches alert on new matching approvals only', () => {
    saveSearch(buyer.id, 'Dubai 42', 'emirates=dubai&contains=42', true);
    const m = createListing(seller, input)!;
    expect(getDB().notifications.some((x) => x.userId === buyer.id && x.type === 'match')).toBe(false);
    adminSetListing(admin, m.id, { status: 'available' });
    expect(getDB().notifications.filter((x) => x.userId === buyer.id && x.type === 'match').length).toBe(1);
  });
});

describe('offers, favourites, compare', () => {
  it('offers need a positive amount and only the seller can accept', () => {
    const m = createListing(seller, input)!;
    adminSetListing(admin, m.id, { status: 'available' });
    const plate = allListings(getDB()).find((x) => x.id === m.id)!;
    expect(makeOffer(plate, buyer, 0, '')).toBe(false);
    expect(makeOffer(plate, buyer, 10000, 'hi')).toBe(true);
    const o = getDB().offers[0];
    respondOffer(buyer, o.id, 'accepted');
    expect(getDB().offers[0].status).toBe('pending');
    respondOffer(seller, o.id, 'accepted');
    expect(getDB().offers[0].status).toBe('accepted');
  });
  it('favourite toggles on and off', () => {
    expect(toggleFavorite(buyer.id, 'pc-001')).toBe(true);
    expect(toggleFavorite(buyer.id, 'pc-001')).toBe(false);
  });
  it('compare holds at most three plates', () => {
    expect(COMPARE_MAX).toBe(3);
    ['pc-001', 'pc-002', 'pc-003'].forEach((id) => expect(toggleCompare(id)).toBe('added'));
    expect(toggleCompare('pc-004')).toBe('full');
    expect(toggleCompare('pc-001')).toBe('removed');
  });
});

describe('valuation never invents data', () => {
  it('is built only from comparable listings', () => {
    const all = publicListings(getDB());
    const v = valuate(all, 'dubai', 'A', '9999');
    expect(v.comparables.length).toBeGreaterThan(0);
    const prices = v.comparables.map((n) => n.price);
    expect(v.low!).toBeGreaterThanOrEqual(Math.min(...prices));
    expect(v.high!).toBeLessThanOrEqual(Math.max(...prices));
    expect(v.transactionsUsed).toBe(0);
    expect(v.confidence).toBe('low');
  });
  it('returns no range when nothing comparable exists', () => {
    const v = valuate([], 'dubai', 'A', '9999');
    expect(v.confidence).toBe('none');
    expect(v.mid).toBeNull();
  });
});

describe('starts / ends / contains filters', () => {
  const allowed = { emirates: [], categories: [], statuses: [], traits: SEARCH_TRAITS } as never;
  it('parse digits only and round-trip through the URL', () => {
    const f = filtersFromParams(new URLSearchParams('starts=7a7&ends=12345678&contains=0'), allowed);
    expect(f.starts).toBe('77');
    expect([f.ends, f.contains]).toEqual(['', '']); // one choice: the first one is kept
    expect(filtersFromParams(new URLSearchParams('ends=12345678'), allowed).ends.length).toBeLessThanOrEqual(5);
    expect(filtersToParams(f).get('starts')).toBe('77');
    expect(activeFilterCount(f)).toBe(1);
  });
  it('filter the list', () => {
    const all = publicListings(getDB());
    const r = applyFilters(all, { ...EMPTY_FILTERS, starts: '7' });
    expect(r.length).toBeGreaterThan(0);
    expect(r.every((n) => n.number.startsWith('7'))).toBe(true);
    expect(applyFilters(all, { ...EMPTY_FILTERS, ends: '0' }).every((n) => n.number.endsWith('0'))).toBe(true);
    expect(applyFilters(all, { ...EMPTY_FILTERS, contains: '88' }).every((n) => n.number.includes('88'))).toBe(true);
  });
});

describe('content & i18n', () => {
  const keys = (o: unknown, p = ''): string[] =>
    o && typeof o === 'object' && !Array.isArray(o)
      ? Object.entries(o as Record<string, unknown>).flatMap(([k, v]) => keys(v, p ? `${p}.${k}` : k))
      : [p];
  it('Arabic and English platform dictionaries have the same keys', () => {
    expect(keys(proAr).sort()).toEqual(keys(proEn).sort());
  });
  it('no empty strings in either dictionary', () => {
    const vals = (o: unknown): string[] => (typeof o === 'string' ? [o] : o && typeof o === 'object' ? Object.values(o).flatMap(vals) : []);
    expect(vals(proEn).filter((s) => !s.trim())).toEqual([]);
    expect(vals(proAr).filter((s) => !s.trim())).toEqual([]);
  });
  it('articles are bilingual and contain no statistics claims', () => {
    for (const a of ARTICLES) {
      expect(a.body.en.length).toBe(a.body.ar.length);
      expect(a.body.en.join(' ')).not.toMatch(/\d+\s?%/);
    }
  });
  it('clean() strips markup and control characters', () => {
    expect(clean('<script>x</script>\u0000ok')).toBe('scriptx/scriptok');
  });
});
