/**
 * Auctions on top of the local data layer: open, sealed and invitation-only, with a (simulated) deposit,
 * scheduled opening and closing, automatic settlement and customer rewards.
 *
 * Every rule is enforced here, not in the pages. In local mode the "server clock" is the visitor's own device
 * and NO MONEY MOVES: a real launch must run these same rules on a server (docs/AUCTIONS.md).
 */
import { SAMPLE_AUCTIONS } from '../data/auctions';
import { ALL_NUMBERS } from '../data/catalog';
import { SITE } from '../config/site';
import type { PlateNumber } from '../data/types';
import { isPriceInRange } from '../utils/validation';
import {
  clean, getDB, nowIso, uid, update,
  type Auction, type AuctionEntry, type AuctionType, type Bid, type DB, type L10n, type RewardKind, type User,
} from './db';
import { adminSetListing, allListings, isPublic, pushNotif } from './market';

const MIN = 60_000, HOUR = 60 * MIN;
const ms = (iso: string) => new Date(iso).getTime();
const iso = (t: number) => new Date(t).toISOString();
const label = (a: Auction) => `${a.plate.code} ${a.plate.number}`.trim();
const aed = (n: number): L10n => ({ en: `AED ${n.toLocaleString('en-US')}`, ar: `${n.toLocaleString('en-US')} درهم` });
const linkOf = (id: string) => `/auctions/${id}`;

/* ------------------------------------------------------------------ reading */

export type Phase = 'draft' | 'upcoming' | 'live' | 'ended' | 'cancelled';
export function phaseOf(a: Auction, now = Date.now()): Phase {
  if (a.cancelled) return 'cancelled';
  if (!a.published) return 'draft';
  if (a.settledAt || now >= ms(a.endAt)) return 'ended';
  return now >= ms(a.startAt) ? 'live' : 'upcoming';
}

export const isDemoBidder = (userId: string) => userId.startsWith('demo-');
export const bidsOf = (d: DB, id: string) => d.bids.filter((b) => b.auctionId === id);
export const entryOf = (d: DB, id: string, userId?: string) => d.auctionEntries.find((e) => e.auctionId === id && e.userId === userId);

/** Highest amount wins; between equal amounts, the earlier one. */
export function topBid(bids: Bid[]): Bid | undefined {
  return bids.reduce<Bid | undefined>((best, b) => (!best || b.amount > best.amount || (b.amount === best.amount && b.at < best.at) ? b : best), undefined);
}

/** May this visitor see the bids and take part? Open and sealed auctions: everyone. */
export function hasAccess(d: DB, a: Auction, viewer: User | null): boolean {
  if (a.type !== 'invite') return true;
  if (!viewer) return false;
  return viewer.role === 'admin' || a.invites.some((i) => i.userId === viewer.id) || !!entryOf(d, a.id, viewer.id)
    || (a.goldAccess && tierOf(pointsOf(d, viewer.id)) === 'gold');
}

/**
 * The bids this visitor may see. Sealed offers stay hidden from everybody, the admin included, until closing;
 * before that a bidder sees only their own.
 */
export function visibleBids(d: DB, a: Auction, viewer: User | null, now = Date.now()): Bid[] {
  const all = bidsOf(d, a.id);
  if (!hasAccess(d, a, viewer)) return [];
  if (a.type !== 'sealed' || phaseOf(a, now) === 'ended') return all;
  return all.filter((b) => b.userId === viewer?.id);
}

/** Lowest amount accepted right now. */
export function minBid(d: DB, a: Auction): number {
  if (a.type === 'sealed') return a.startPrice;
  const top = topBid(bidsOf(d, a.id));
  return top ? top.amount + a.increment : a.startPrice;
}

/** Bidders are shown by number, in the order they joined the bidding, never by name. */
export function bidderNo(d: DB, auctionId: string, userId: string): number {
  return [...new Set(bidsOf(d, auctionId).map((b) => b.userId))].indexOf(userId) + 1;
}

export const activeAuctionFor = (d: DB, plateId: string, now = Date.now()) =>
  d.auctions.find((a) => a.plateId === plateId && ['upcoming', 'live'].includes(phaseOf(a, now)));

/** Plates that can go to auction: published, not sold, and not already in one. */
export const auctionablePlates = (d: DB, keep?: string): PlateNumber[] =>
  allListings(d).filter((n) => n.id === keep || (isPublic(n) && n.status !== 'sold'
    && !d.auctions.some((a) => a.plateId === n.id && !a.cancelled && (!a.settledAt || a.outcome === 'pending'))));

/* ------------------------------------------------------------------ rewards */

export type Tier = 'member' | 'silver' | 'gold';
export const POINTS: Record<Exclude<RewardKind, 'adjust'>, number> = { bid: 50, win: 200, default: -200 };
export const TIERS: { id: Tier; from: number; depositCut: number }[] = [
  { id: 'member', from: 0, depositCut: 0 }, { id: 'silver', from: 200, depositCut: 5 }, { id: 'gold', from: 500, depositCut: 10 },
];
export const MIN_DEPOSIT_PCT = 5;
export const pointsOf = (d: DB, userId: string) => Math.max(0, d.rewards.reduce((n, r) => (r.userId === userId ? n + r.points : n), 0));
export const tierOf = (points: number): Tier => [...TIERS].reverse().find((t) => points >= t.from)!.id;

/** Silver and Gold members leave a smaller deposit. */
export function depositPctFor(d: DB, a: Auction, userId?: string): number {
  if (!userId) return a.depositPct;
  const cut = TIERS.find((t) => t.id === tierOf(pointsOf(d, userId)))!.depositCut;
  return Math.max(Math.min(MIN_DEPOSIT_PCT, a.depositPct), a.depositPct - cut);
}

function reward(d: DB, userId: string, kind: Exclude<RewardKind, 'adjust'>, auctionId: string) {
  if (d.rewards.some((r) => r.userId === userId && r.kind === kind && r.auctionId === auctionId)) return; // once per auction
  d.rewards.push({ id: uid('r'), userId, kind, points: POINTS[kind], auctionId, at: nowIso() });
}

export function adjustPoints(actor: User, userId: string, points: number) {
  const n = Math.round(points);
  if (actor.role !== 'admin' || !n || Math.abs(n) > 10_000) return;
  update((d) => { d.rewards.push({ id: uid('r'), userId, kind: 'adjust', points: n, auctionId: null, at: nowIso() }); });
}

/* ------------------------------------------------------------------ taking part */

export type JoinError = 'login' | 'role' | 'owner' | 'access' | 'closed' | 'limit' | 'lower';
export type BidError = JoinError | 'join' | 'amount' | 'min' | 'over' | 'leading';

function whoCannot(d: DB, a: Auction, user: User | null): JoinError | null {
  const u = user && d.users.find((x) => x.id === user.id);
  if (!u || !u.active) return 'login';
  if (u.role === 'admin') return 'role'; // whoever runs the auction does not bid in it
  if (allListings(d).find((n) => n.id === a.plateId)?.ownerId === u.id) return 'owner';
  return hasAccess(d, a, u) ? null : 'access';
}

/** Reason this visitor cannot take part, or null. */
export const blockedReason = (d: DB, a: Auction, user: User | null) => whoCannot(d, a, user);

/** Registers a bidder with their own maximum; the deposit is a share of it. Calling it again can only raise the maximum. */
export function joinAuction(user: User | null, auctionId: string, limitRaw: number, now = Date.now()): JoinError | null {
  const d0 = getDB();
  const a = d0.auctions.find((x) => x.id === auctionId);
  if (!a || !['upcoming', 'live'].includes(phaseOf(a, now))) return 'closed';
  const no = whoCannot(d0, a, user);
  if (no) return no;
  const limit = Math.round(limitRaw);
  if (!isPriceInRange(limit) || limit < minBid(d0, a)) return 'limit';
  const mine = entryOf(d0, a.id, user!.id);
  if (mine && limit <= mine.limit) return 'lower';
  const deposit = Math.ceil((limit * depositPctFor(d0, a, user!.id)) / 100);
  update((d) => {
    const e = entryOf(d, a.id, user!.id);
    if (e) Object.assign(e, { limit, deposit: Math.max(e.deposit, deposit), at: iso(now) });
    else d.auctionEntries.push({ auctionId: a.id, userId: user!.id, limit, deposit, status: 'held', at: iso(now) });
  });
  return null;
}

/** Leaving is possible only before the first bid. */
export function leaveAuction(user: User, auctionId: string): boolean {
  const d0 = getDB();
  if (bidsOf(d0, auctionId).some((b) => b.userId === user.id) || entryOf(d0, auctionId, user.id)?.status !== 'held') return false;
  update((d) => { d.auctionEntries = d.auctionEntries.filter((e) => !(e.auctionId === auctionId && e.userId === user.id)); });
  return true;
}

export function redeemInvite(user: User, auctionId: string, codeRaw: string): boolean {
  const code = clean(codeRaw, 20).toUpperCase();
  const ok = (i: Auction['invites'][number]) => i.code === code && (i.userId === null || i.userId === user.id || !!i.reusable);
  if (!code || !getDB().auctions.find((a) => a.id === auctionId)?.invites.some(ok)) return false;
  update((d) => {
    const a = d.auctions.find((x) => x.id === auctionId)!;
    const i = a.invites.find(ok)!;
    if (i.reusable) { if (!a.invites.some((x) => x.userId === user.id)) a.invites.push({ code: '', label: user.name, userId: user.id }); }
    else i.userId = user.id;
  });
  return true;
}

export function placeBid(user: User | null, auctionId: string, amountRaw: number, now = Date.now()): BidError | null {
  const d0 = getDB();
  const a = d0.auctions.find((x) => x.id === auctionId);
  if (!a || phaseOf(a, now) !== 'live') return 'closed';
  const no = whoCannot(d0, a, user);
  if (no) return no;
  const me = user!.id;
  const entry = entryOf(d0, a.id, me);
  if (!entry || entry.status !== 'held') return 'join';
  const amount = Number(amountRaw);
  if (!Number.isInteger(amount) || !isPriceInRange(amount)) return 'amount';
  const top = topBid(bidsOf(d0, a.id));
  if (a.type !== 'sealed' && top?.userId === me) return 'leading';
  if (amount < minBid(d0, a)) return 'min';
  if (amount > entry.limit) return 'over';
  update((d) => {
    const x = d.auctions.find((y) => y.id === auctionId)!;
    // A sealed auction keeps one offer per bidder: a new one replaces it.
    if (x.type === 'sealed') d.bids = d.bids.filter((b) => !(b.auctionId === x.id && b.userId === me));
    d.bids.push({ id: uid('b'), auctionId: x.id, userId: me, amount, at: iso(now) });
    reward(d, me, 'bid', x.id);
    if (x.type === 'sealed') return;
    if (x.extendMin && ms(x.endAt) - now < x.extendMin * MIN) { x.endAt = iso(now + x.extendMin * MIN); x.extensions += 1; }
    if (top) pushNotif(d, top.userId, 'auction', { en: `You were outbid on ${label(x)}`, ar: `تجاوزك مزايد آخر على ${label(x)}` },
      { en: `The highest bid is now ${aed(amount).en}.`, ar: `أعلى مزايدة الآن ${aed(amount).ar}.` }, linkOf(x.id));
  });
  return null;
}

/* ------------------------------------------------------------------ the clock: opening, closing, samples */

function settle(d: DB, a: Auction, now: number) {
  const bids = bidsOf(d, a.id);
  const top = topBid(bids);
  const won = !!top && (a.reserve == null || top.amount >= a.reserve);
  a.settledAt = iso(now);
  a.outcome = won ? 'pending' : 'unsold';
  a.winnerId = won ? top!.userId : null;
  a.finalPrice = won ? top!.amount : null;
  for (const e of d.auctionEntries.filter((x) => x.auctionId === a.id && x.status === 'held')) {
    if (won && e.userId === a.winnerId) {
      pushNotif(d, e.userId, 'auction', { en: `You won ${label(a)}`, ar: `فزت بمزاد ${label(a)}` },
        { en: `Your winning bid is ${aed(a.finalPrice!).en}. Next: complete the sale and the official transfer.`, ar: `مزايدتك الفائزة ${aed(a.finalPrice!).ar}. الخطوة التالية: إتمام البيع ونقل الملكية رسمياً.` }, linkOf(a.id));
    } else {
      e.status = 'released';
      pushNotif(d, e.userId, 'auction', { en: `Auction closed: ${label(a)}`, ar: `أُقفل مزاد ${label(a)}` },
        { en: 'You did not win this time. Your deposit has been released.', ar: 'لم يكن الفوز من نصيبك هذه المرة، وتم تحرير تأمينك.' }, linkOf(a.id));
    }
  }
  d.users.filter((u) => u.role === 'admin').forEach((u) => pushNotif(d, u.id, 'auction', { en: `Auction closed: ${label(a)}`, ar: `أُقفل مزاد ${label(a)}` },
    won ? { en: `Winning bid ${aed(a.finalPrice!).en}.`, ar: `المزايدة الفائزة ${aed(a.finalPrice!).ar}.` }
      : { en: top ? 'The reserve price was not met.' : 'There were no bids.', ar: top ? 'لم يتحقق السعر الاحتياطي.' : 'لم تُقدَّم أي مزايدة.' }, '/admin?tab=auctions'));
}

function makeSample(id: string, now: number): { auction: Auction; bids: Bid[] } | null {
  const s = SAMPLE_AUCTIONS.find((x) => x.id === id);
  const n = s && ALL_NUMBERS.find((x) => x.id === s.plateId);
  if (!s || !n) return null;
  const bids = s.bids.map(([who, amount, ago], i): Bid => ({ id: `${id}-b${i}`, auctionId: id, userId: `demo-${who}`, amount, at: iso(now - ago * HOUR) }));
  const top = topBid(bids);
  return {
    bids,
    auction: {
      id, plateId: n.id, plate: { code: n.code, number: n.number, emirate: n.emirate, vehicle: n.vehicle }, type: s.type,
      startPrice: s.startPrice, increment: s.increment, reserve: s.reserve, depositPct: 20,
      startAt: iso(now + s.startIn * HOUR), endAt: iso(now + s.endIn * HOUR), extendMin: 2, extensions: 0, goldAccess: s.type === 'invite',
      notes: '', published: true, cancelled: false, invites: s.invite ? [{ code: s.invite, label: 'Demo', userId: null, reusable: true }] : [],
      createdAt: iso(now), settledAt: s.finished ? iso(now + s.endIn * HOUR) : null, outcome: s.finished ? 'completed' : null,
      winnerId: s.finished ? top!.userId : null, finalPrice: s.finished ? top!.amount : null, sample: true,
    },
  };
}

const sampleIsStale = (d: DB, id: string, now: number) => {
  const a = d.auctions.find((x) => x.id === id);
  if (!a) return true;
  if (!a.sample || a.edited || now < ms(a.endAt) + 24 * HOUR) return false;
  return !d.auctionEntries.some((e) => e.auctionId === id); // somebody here took part: keep their record
};

function putSample(d: DB, id: string, now: number) {
  const s = makeSample(id, now);
  if (!s) return;
  d.auctions = [...d.auctions.filter((a) => a.id !== id), s.auction];
  d.bids = [...d.bids.filter((b) => b.auctionId !== id), ...s.bids];
}

/** Opens, closes and settles whatever is due, and renews the samples. Writes only when something changed. */
export function tickAuctions(now = Date.now()) {
  const d0 = getDB();
  const due = (a: Auction) => a.published && !a.cancelled && !a.settledAt && now >= ms(a.endAt);
  const opened = (a: Auction) => !a.startNotified && phaseOf(a, now) === 'live';
  const stale = SITE.demoMode ? SAMPLE_AUCTIONS.filter((s) => sampleIsStale(d0, s.id, now)).map((s) => s.id) : [];
  if (!stale.length && !d0.auctions.some((a) => due(a) || opened(a))) return;
  update((d) => {
    d.auctions.filter(due).forEach((a) => settle(d, a, now));
    stale.forEach((id) => putSample(d, id, now));
    d.auctions.filter(opened).forEach((a) => {
      a.startNotified = true;
      d.auctionEntries.filter((e) => e.auctionId === a.id && e.status === 'held' && e.at < a.startAt).forEach((e) => pushNotif(d, e.userId, 'auction',
        { en: `Bidding is open: ${label(a)}`, ar: `بدأت المزايدة على ${label(a)}` }, { en: 'The auction you joined has started.', ar: 'بدأ المزاد الذي سجّلت فيه.' }, linkOf(a.id)));
    });
  });
}

/** Admin: put every sample auction back to its first state, removing what was done in it on this device. */
export function resetSamples(actor: User, now = Date.now()) {
  if (actor.role !== 'admin' || !SITE.demoMode) return;
  update((d) => {
    const ids = SAMPLE_AUCTIONS.map((s) => s.id);
    d.auctionEntries = d.auctionEntries.filter((e) => !ids.includes(e.auctionId));
    d.rewards = d.rewards.filter((r) => !r.auctionId || !ids.includes(r.auctionId));
    ids.forEach((id) => putSample(d, id, now));
  });
}

/* ------------------------------------------------------------------ management (admin) */

export interface AuctionInput {
  plateId: string; type: AuctionType; startPrice: number; increment: number; reserve: number | null; depositPct: number;
  startAt: string; endAt: string; extendMin: number; goldAccess: boolean; notes: string; ownerAgreed: boolean; published: boolean;
}
export type FormError = 'plate' | 'startPrice' | 'increment' | 'reserve' | 'deposit' | 'startAt' | 'endAt' | 'owner' | 'locked';
export const MIN_LENGTH_MIN = 10;

export function checkAuction(d: DB, i: AuctionInput, id?: string, now = Date.now()): FormError[] {
  const bad: FormError[] = [];
  const cur = d.auctions.find((a) => a.id === id);
  if (!auctionablePlates(d, cur?.plateId).some((n) => n.id === i.plateId)) bad.push('plate');
  if (!isPriceInRange(i.startPrice)) bad.push('startPrice');
  if (!Number.isInteger(i.increment) || i.increment < 50 || i.increment > 1_000_000) bad.push('increment');
  if (i.reserve != null && !(isPriceInRange(i.reserve) && i.reserve >= i.startPrice)) bad.push('reserve');
  if (!(i.depositPct >= MIN_DEPOSIT_PCT && i.depositPct <= 50)) bad.push('deposit');
  const s = ms(i.startAt), e = ms(i.endAt);
  if (!Number.isFinite(s)) bad.push('startAt');
  if (!Number.isFinite(e) || e <= now || e - s < MIN_LENGTH_MIN * MIN) bad.push('endAt');
  if (!i.ownerAgreed) bad.push('owner');
  return bad;
}

/** Once somebody has joined, the terms they agreed to are fixed: only the closing time and the notes can change. */
export const termsLocked = (d: DB, id: string) => d.auctionEntries.some((e) => e.auctionId === id) || d.bids.some((b) => b.auctionId === id);

export function saveAuction(actor: User, input: AuctionInput, id?: string, now = Date.now()): { id?: string; errors: FormError[] } {
  if (actor.role !== 'admin') return { errors: ['locked'] };
  const d0 = getDB();
  const cur = d0.auctions.find((a) => a.id === id);
  if (id && (!cur || !['draft', 'upcoming', 'live'].includes(phaseOf(cur, now)))) return { errors: ['locked'] };
  const locked = !!cur && termsLocked(d0, cur.id);
  const i: AuctionInput = locked
    ? { ...input, plateId: cur!.plateId, type: cur!.type, startPrice: cur!.startPrice, increment: cur!.increment, reserve: cur!.reserve, depositPct: cur!.depositPct, startAt: cur!.startAt, extendMin: cur!.extendMin, goldAccess: cur!.goldAccess, published: true }
    : input;
  const errors = checkAuction(d0, i, id, now);
  if (locked && ms(i.endAt) < ms(cur!.endAt) && !errors.includes('endAt')) errors.push('endAt'); // bidders were promised at least this long
  if (errors.length) return { errors };
  const n = allListings(d0).find((x) => x.id === i.plateId)!;
  const newId = id ?? uid('a');
  update((d) => {
    const fields = {
      plateId: n.id, plate: { code: n.code, number: n.number, emirate: n.emirate, vehicle: n.vehicle }, type: i.type, startPrice: Math.round(i.startPrice), increment: i.increment,
      reserve: i.reserve == null ? null : Math.round(i.reserve), depositPct: i.depositPct, startAt: iso(ms(i.startAt)), endAt: iso(ms(i.endAt)), extendMin: Math.min(30, Math.max(0, i.extendMin)),
      goldAccess: i.type === 'invite' && i.goldAccess, notes: clean(i.notes, 600), published: i.published, edited: true,
    };
    const x = d.auctions.find((a) => a.id === id);
    if (x) Object.assign(x, fields);
    else d.auctions.unshift({ id: newId, ...fields, extensions: 0, cancelled: false, invites: [], createdAt: iso(now), settledAt: null, outcome: null, winnerId: null, finalPrice: null });
    if (i.published && !cur?.published && n.ownerId) pushNotif(d, n.ownerId, 'auction', { en: `${label({ plate: n } as unknown as Auction)} is going to auction`, ar: `لوحتك ${n.code} ${n.number} في المزاد` },
      { en: 'See the opening and closing times.', ar: 'اطّلع على موعد الفتح والإقفال.' }, linkOf(newId));
  });
  return { id: newId, errors: [] };
}

const adminEdit = (actor: User, id: string, fn: (a: Auction, d: DB) => void) => {
  if (actor.role !== 'admin') return;
  update((d) => { const a = d.auctions.find((x) => x.id === id); if (a) { fn(a, d); a.edited = true; } });
};

export function extendAuction(actor: User, id: string, hours: number, now = Date.now()) {
  adminEdit(actor, id, (a, d) => {
    if (phaseOf(a, now) !== 'live' || !(hours > 0 && hours <= 168)) return;
    a.endAt = iso(ms(a.endAt) + hours * HOUR);
    d.auctionEntries.filter((e) => e.auctionId === id && e.status === 'held').forEach((e) => pushNotif(d, e.userId, 'auction',
      { en: `Closing time moved: ${label(a)}`, ar: `تغيّر موعد إقفال ${label(a)}` }, { en: 'The auction now closes later.', ar: 'تم تمديد المزاد إلى موعد لاحق.' }, linkOf(id)));
  });
}

export function closeNow(actor: User, id: string, now = Date.now()) {
  adminEdit(actor, id, (a, d) => { if (phaseOf(a, now) === 'live') { a.endAt = iso(now); settle(d, a, now); } });
}

export function cancelAuction(actor: User, id: string, reason: string, now = Date.now()) {
  adminEdit(actor, id, (a, d) => {
    if (!['draft', 'upcoming', 'live'].includes(phaseOf(a, now))) return;
    a.cancelled = true;
    a.cancelReason = clean(reason, 200);
    d.auctionEntries.filter((e) => e.auctionId === id && e.status === 'held').forEach((e) => {
      e.status = 'released';
      pushNotif(d, e.userId, 'auction', { en: `Auction cancelled: ${label(a)}`, ar: `أُلغي مزاد ${label(a)}` },
        { en: `Your deposit has been released. ${a.cancelReason}`.trim(), ar: `تم تحرير تأمينك. ${a.cancelReason}`.trim() }, linkOf(id));
    });
  });
}

/** After closing: the sale went through, or the winner withdrew and loses the deposit. */
export function finishSale(actor: User, id: string, result: 'completed' | 'defaulted') {
  const a0 = getDB().auctions.find((a) => a.id === id);
  if (actor.role !== 'admin' || a0?.outcome !== 'pending' || !a0.winnerId) return;
  adminEdit(actor, id, (a, d) => {
    a.outcome = result;
    const ok = result === 'completed';
    const e = entryOf(d, id, a.winnerId!);
    if (e) e.status = ok ? 'applied' : 'forfeited';
    if (isDemoBidder(a.winnerId!)) return;
    reward(d, a.winnerId!, ok ? 'win' : 'default', id);
    pushNotif(d, a.winnerId!, 'auction', ok ? { en: `Sale completed: ${label(a)}`, ar: `اكتمل بيع ${label(a)}` } : { en: `Sale not completed: ${label(a)}`, ar: `لم يكتمل بيع ${label(a)}` },
      ok ? { en: `You earned ${POINTS.win} points.`, ar: `حصلت على ${POINTS.win} نقطة.` } : { en: 'The deposit was kept under the auction terms.', ar: 'تمت مصادرة التأمين حسب شروط المزاد.' }, '/account?tab=rewards');
  });
  // Sample plates stay in the catalogue so the demo can run again.
  if (result === 'completed' && !a0.sample) adminSetListing(actor, a0.plateId, { status: 'sold', soldPrice: a0.finalPrice, soldPriceDisclosed: false });
}

const CODE = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O or 1/I
const newCode = () => [...crypto.getRandomValues(new Uint8Array(8))].map((x) => CODE[x % CODE.length]).join('');

/** One single-use code per person. If the email belongs to a member here, they are let in and notified at once. */
export function invite(actor: User, id: string, who: string): string | null {
  const a0 = getDB().auctions.find((a) => a.id === id);
  const name = clean(who, 80);
  if (actor.role !== 'admin' || a0?.type !== 'invite' || !name) return null;
  const code = newCode();
  adminEdit(actor, id, (a, d) => {
    const u = d.users.find((x) => x.email === name.toLowerCase() && x.role !== 'admin');
    a.invites.push({ code, label: name, userId: u?.id ?? null });
    if (u) pushNotif(d, u.id, 'auction', { en: `You are invited: ${label(a)}`, ar: `أنت مدعو إلى مزاد ${label(a)}` },
      { en: 'This auction is by invitation only.', ar: 'هذا المزاد بالدعوات فقط.' }, linkOf(id));
  });
  return code;
}

export function revokeInvite(actor: User, id: string, code: string) {
  adminEdit(actor, id, (a, d) => {
    // Someone who already joined keeps their place.
    a.invites = a.invites.filter((i) => i.code !== code || (!!i.userId && !!entryOf(d, id, i.userId)));
  });
}

export const entriesOf = (d: DB, id: string): AuctionEntry[] => d.auctionEntries.filter((e) => e.auctionId === id);

/* ------------------------------------------------------------------ dates: always UAE time (UTC+4, no daylight saving) */

export const toUaeInput = (isoStr: string) => iso(ms(isoStr) + 4 * HOUR).slice(0, 16);
export const fromUaeInput = (v: string) => { const t = new Date(`${v}:00+04:00`).getTime(); return Number.isFinite(t) ? iso(t) : ''; };
export function formatUae(isoStr: string, lang: 'ar' | 'en') {
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-AE-u-nu-latn' : 'en-GB', { timeZone: 'Asia/Dubai', weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(isoStr));
}
