import { beforeEach, describe, expect, it } from 'vitest';
import { __EMPTY, __setState, getDB, update, type User } from '../src/services/db';
import {
  adjustPoints, auctionablePlates, cancelAuction, closeNow, depositPctFor, entryOf, extendAuction, finishSale, fromUaeInput, hasAccess, invite, joinAuction, leaveAuction, minBid,
  phaseOf, placeBid, pointsOf, redeemInvite, resetSamples, revokeInvite, saveAuction, tickAuctions, tierOf, toUaeInput, visibleBids, type AuctionInput,
} from '../src/services/auctions';
import { allListings, createListing, adminSetListing } from '../src/services/market';
import { SAMPLE_AUCTIONS } from '../src/data/auctions';
import { ALL_NUMBERS } from '../src/data/catalog';
import aEn from '../src/i18n/auc-en';
import aAr from '../src/i18n/auc-ar';

const H = 36e5, M = 6e4;
const T0 = Date.parse('2027-01-10T08:00:00Z');
const mk = (id: string, role: User['role']): User => ({
  id, email: `${id}@test.example`, name: id, phone: '', role, passHash: 'x', salt: 'y', active: true, createdAt: new Date(T0).toISOString(), verification: 'none',
  prefs: { newMatches: true, priceChanges: true, statusUpdates: true, inquiries: true, offers: true },
});
const admin = mk('admin1', 'admin'), ann = mk('ann', 'buyer'), bob = mk('bob', 'buyer'), sam = mk('sam', 'seller');
const base: AuctionInput = {
  plateId: 'pc-001', type: 'open', startPrice: 10000, increment: 500, reserve: null, depositPct: 20, startAt: new Date(T0).toISOString(), endAt: new Date(T0 + 24 * H).toISOString(),
  extendMin: 2, goldAccess: false, notes: '', ownerAgreed: true, published: true,
};
const make = (p: Partial<AuctionInput> = {}) => { const r = saveAuction(admin, { ...base, ...p }, undefined, T0); expect(r.errors).toEqual([]); return r.id!; };
const get = (id: string) => getDB().auctions.find((a) => a.id === id)!;
const join = (u: User, id: string, limit = 50000, now = T0) => joinAuction(u, id, limit, now);

beforeEach(() => { const d = structuredClone(__EMPTY); d.users = [admin, ann, bob, sam]; __setState(d); });

describe('bidding', () => {
  it('needs a deposit first, then respects the start, the raise and the limit', () => {
    const id = make();
    expect(placeBid(ann, id, 10000, T0)).toBe('join');
    expect(join(ann, id, 9000)).toBe('limit');
    expect(join(ann, id, 12000)).toBeNull();
    expect(entryOf(getDB(), id, ann.id)).toMatchObject({ deposit: 2400, status: 'held' });
    expect(placeBid(ann, id, 9999, T0)).toBe('min');
    expect(placeBid(ann, id, 10000.5, T0)).toBe('amount');
    expect(placeBid(ann, id, 12500, T0)).toBe('over');
    expect(placeBid(ann, id, 10000, T0)).toBeNull();
    expect(placeBid(ann, id, 11000, T0)).toBe('leading');
    expect(minBid(getDB(), get(id))).toBe(10500);
    join(bob, id);
    expect(placeBid(bob, id, 10400, T0)).toBe('min');
    expect(placeBid(bob, id, 10500, T0)).toBeNull();
    expect(getDB().notifications.some((n) => n.userId === ann.id && /outbid/.test(n.title.en))).toBe(true);
    expect(join(ann, id, 11000)).toBe('lower');
    expect(join(ann, id, 20000)).toBeNull();
    expect(entryOf(getDB(), id, ann.id)!.deposit).toBe(4000);
  });
  it('refuses visitors, the administrator, the owner and suspended accounts', () => {
    const m = createListing(sam, { code: 'K', number: '4242', emirate: 'dubai', category: 'pattern', price: 12000, negotiable: true, description: '', ownerConfirmed: true })!;
    adminSetListing(admin, m.id, { status: 'available' });
    const id = make({ plateId: m.id });
    expect(joinAuction(null, id, 50000, T0)).toBe('login');
    expect(join(admin, id)).toBe('role');
    expect(join(sam, id)).toBe('owner');
    update((d) => { d.users.find((u) => u.id === ann.id)!.active = false; });
    expect(join(ann, id)).toBe('login');
  });
  it('allows leaving only before the first bid', () => {
    const id = make(); join(ann, id);
    expect(leaveAuction(ann, id)).toBe(true);
    join(ann, id); placeBid(ann, id, 10000, T0);
    expect(leaveAuction(ann, id)).toBe(false);
  });
});

describe('dates and closing', () => {
  it('opens and closes on time and refuses early or late bids', () => {
    const id = make({ startAt: new Date(T0 + H).toISOString() });
    expect(phaseOf(get(id), T0)).toBe('upcoming');
    expect(join(ann, id)).toBeNull();
    expect(placeBid(ann, id, 10000, T0)).toBe('closed');
    tickAuctions(T0 + H);
    expect(getDB().notifications.filter((n) => n.userId === ann.id && /open/i.test(n.title.en))).toHaveLength(1);
    expect(placeBid(ann, id, 10000, T0 + H)).toBeNull();
    expect(placeBid(ann, id, 20000, T0 + 24 * H)).toBe('closed');
  });
  it('a late bid moves closing; an earlier one does not', () => {
    const id = make(); join(ann, id); join(bob, id);
    placeBid(ann, id, 10000, T0 + 23 * H);
    expect(get(id).extensions).toBe(0);
    placeBid(bob, id, 11000, T0 + 24 * H - M);
    expect(Date.parse(get(id).endAt)).toBe(T0 + 24 * H + M);
    expect(get(id).extensions).toBe(1);
  });
  it('settles once: the highest bid wins, other deposits are released', () => {
    const id = make(); join(ann, id); join(bob, id);
    placeBid(ann, id, 10000, T0); placeBid(bob, id, 15000, T0);
    tickAuctions(T0 + 25 * H);
    const n = getDB().notifications.length;
    tickAuctions(T0 + 26 * H);
    expect(getDB().notifications.length).toBe(n);
    expect(get(id)).toMatchObject({ outcome: 'pending', winnerId: bob.id, finalPrice: 15000 });
    expect(entryOf(getDB(), id, ann.id)!.status).toBe('released');
    expect(entryOf(getDB(), id, bob.id)!.status).toBe('held');
  });
  it('does not sell below the reserve', () => {
    const id = make({ reserve: 30000 }); join(ann, id); placeBid(ann, id, 12000, T0);
    tickAuctions(T0 + 25 * H);
    expect(get(id)).toMatchObject({ outcome: 'unsold', winnerId: null });
    expect(entryOf(getDB(), id, ann.id)!.status).toBe('released');
  });
  it('reads and writes dates in UAE time', () => {
    expect(toUaeInput('2027-01-10T20:30:00.000Z')).toBe('2027-01-11T00:30');
    expect(fromUaeInput('2027-01-11T00:30')).toBe('2027-01-10T20:30:00.000Z');
    expect(fromUaeInput('')).toBe('');
  });
});

describe('sealed auctions', () => {
  it('hide every amount until closing, from the administrator too', () => {
    const id = make({ type: 'sealed' }); join(ann, id); join(bob, id);
    expect(placeBid(ann, id, 20000, T0)).toBeNull();
    expect(placeBid(bob, id, 20000, T0 + M)).toBeNull();
    expect(placeBid(ann, id, 18000, T0 + 2 * M)).toBeNull(); // replaces the first offer
    expect(visibleBids(getDB(), get(id), admin, T0 + H)).toHaveLength(0);
    expect(visibleBids(getDB(), get(id), null, T0 + H)).toHaveLength(0);
    expect(visibleBids(getDB(), get(id), ann, T0 + H).map((b) => b.amount)).toEqual([18000]);
    tickAuctions(T0 + 25 * H);
    expect(visibleBids(getDB(), get(id), null, T0 + 25 * H)).toHaveLength(2);
    expect(get(id).winnerId).toBe(bob.id);
    expect(getDB().notifications.some((n) => /outbid/.test(n.title.en))).toBe(false);
  });
  it('the earlier of two equal offers wins', () => {
    const id = make({ type: 'sealed' }); join(ann, id); join(bob, id);
    placeBid(bob, id, 20000, T0); placeBid(ann, id, 20000, T0 + M);
    tickAuctions(T0 + 25 * H);
    expect(get(id).winnerId).toBe(bob.id);
  });
});

describe('invitation auctions', () => {
  it('let in only invited people, one per code', () => {
    const id = make({ type: 'invite' });
    expect(join(ann, id)).toBe('access');
    const code = invite(admin, id, 'A guest')!;
    expect(redeemInvite(ann, id, 'WRONG')).toBe(false);
    expect(redeemInvite(ann, id, code.toLowerCase())).toBe(true);
    expect(redeemInvite(bob, id, code)).toBe(false);
    expect(join(ann, id)).toBeNull();
    expect(visibleBids(getDB(), get(id), bob, T0)).toHaveLength(0);
    revokeInvite(admin, id, code);
    expect(hasAccess(getDB(), get(id), ann)).toBe(true); // already joined
    expect(invite(ann, id, 'x')).toBeNull();
  });
  it('a member invited by email enters at once; gold members only when allowed', () => {
    const id = make({ type: 'invite', goldAccess: true });
    invite(admin, id, 'ANN@test.example');
    expect(hasAccess(getDB(), get(id), ann)).toBe(true);
    expect(hasAccess(getDB(), get(id), bob)).toBe(false);
    adjustPoints(admin, bob.id, 500);
    expect(hasAccess(getDB(), get(id), bob)).toBe(true);
  });
});

describe('management', () => {
  it('checks the form and allows only the administrator', () => {
    expect(saveAuction(ann, base, undefined, T0).errors).toEqual(['locked']);
    const bad = saveAuction(admin, { ...base, plateId: 'pc-019', startPrice: 1, increment: 10, reserve: 5, depositPct: 90, endAt: base.startAt, ownerAgreed: false }, undefined, T0).errors;
    expect(bad).toEqual(['plate', 'startPrice', 'increment', 'reserve', 'deposit', 'endAt', 'owner']);
    make();
    expect(auctionablePlates(getDB()).some((n) => n.id === 'pc-001')).toBe(false);
    expect(saveAuction(admin, base, undefined, T0).errors).toEqual(['plate']);
  });
  it('fixes the terms once somebody joined; closing can only move later', () => {
    const id = make(); join(ann, id);
    expect(saveAuction(admin, { ...base, startPrice: 90000, endAt: new Date(T0 + 48 * H).toISOString() }, id, T0).errors).toEqual([]);
    expect(get(id).startPrice).toBe(10000);
    expect(Date.parse(get(id).endAt)).toBe(T0 + 48 * H);
    expect(saveAuction(admin, { ...base, endAt: new Date(T0 + 2 * H).toISOString() }, id, T0).errors).toEqual(['endAt']);
    extendAuction(admin, id, 24, T0);
    expect(Date.parse(get(id).endAt)).toBe(T0 + 72 * H);
  });
  it('cancelling releases deposits', () => {
    const id = make(); join(ann, id); cancelAuction(admin, id, 'Owner withdrew', T0);
    expect(phaseOf(get(id), T0)).toBe('cancelled');
    expect(entryOf(getDB(), id, ann.id)!.status).toBe('released');
  });
  it('a completed sale marks the plate sold and earns points; a withdrawal costs the deposit', () => {
    const id = make(); join(ann, id); placeBid(ann, id, 10000, T0); closeNow(admin, id, T0 + H);
    finishSale(ann, id, 'completed');
    expect(get(id).outcome).toBe('pending');
    finishSale(admin, id, 'completed');
    expect(entryOf(getDB(), id, ann.id)!.status).toBe('applied');
    expect(allListings(getDB()).find((n) => n.id === 'pc-001')!.status).toBe('sold');
    expect(pointsOf(getDB(), ann.id)).toBe(250);
    expect(tierOf(250)).toBe('silver');
    const b = make({ plateId: 'pc-002' });
    expect(depositPctFor(getDB(), get(b), ann.id)).toBe(15);
    join(ann, b); placeBid(ann, b, 10000, T0); closeNow(admin, b, T0 + H); finishSale(admin, b, 'defaulted');
    expect(entryOf(getDB(), b, ann.id)!.status).toBe('forfeited');
    expect(pointsOf(getDB(), ann.id)).toBe(100);
  });
  it('points for bidding are given once per auction', () => {
    const id = make(); join(ann, id); join(bob, id);
    placeBid(ann, id, 10000, T0); placeBid(bob, id, 11000, T0); placeBid(ann, id, 12000, T0);
    expect(pointsOf(getDB(), ann.id)).toBe(50);
  });
});

describe('sample auctions', () => {
  it('use existing published plates and valid bids', () => {
    for (const s of SAMPLE_AUCTIONS) {
      const n = ALL_NUMBERS.find((x) => x.id === s.plateId)!;
      expect(n.status).toBe('available');
      s.bids.forEach(([, amount, ago], i) => {
        expect(amount).toBeGreaterThanOrEqual(s.startPrice);
        expect(ago).toBeLessThan(-s.startIn);
        if (s.type !== 'sealed' && i) expect(amount).toBeGreaterThanOrEqual(s.bids[i - 1][1] + s.increment);
      });
    }
  });
  it('are renewed after they end, unless somebody took part', () => {
    tickAuctions(T0);
    expect(getDB().auctions).toHaveLength(SAMPLE_AUCTIONS.length);
    join(ann, 'au-002');
    tickAuctions(T0 + 60 * H);
    expect(phaseOf(get('au-001'), T0 + 60 * H)).toBe('live');
    expect(phaseOf(get('au-002'), T0 + 60 * H)).toBe('ended');
    resetSamples(admin, T0 + 60 * H);
    expect(phaseOf(get('au-002'), T0 + 60 * H)).toBe('live');
  });
});

it('Arabic and English auction texts have the same keys and placeholders, none empty', () => {
  const flat = (o: object, p = ''): [string, string][] => Object.entries(o).flatMap(([k, v]) => (typeof v === 'string' ? [[p + k, v] as [string, string]] : flat(v, `${p + k}.`)));
  const e = flat(aEn), r = flat(aAr);
  expect(r.map(([k]) => k).sort()).toEqual(e.map(([k]) => k).sort());
  const ar = new Map(r);
  const ph = (s: string) => [...new Set(s.match(/\{\w+\}/g) ?? [])].sort().join();
  for (const [k, v] of e) { expect(ar.get(k)?.trim(), k).toBeTruthy(); expect(ph(ar.get(k)!), k).toBe(ph(v)); }
});
