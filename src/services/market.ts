/**
 * Marketplace logic on top of the local data layer: listings (sample + member), favourites,
 * enquiries, offers, saved searches & alerts, notifications, reports, concierge, verification,
 * event tracking and the indicative valuation framework.
 */
import { useMemo } from 'react';
import { ALL_NUMBERS, CATEGORIES, EMIRATES, STATUSES } from '../data/catalog';
import { vehicleOf, type CategoryId, type EmirateId, type PlateNumber, type VehicleType } from '../data/types';
import { isRegisteredCode } from '../data/plateCodes';
import { deletePhotos } from './photos';
import { formatPriceInline } from '../utils/format';
import { isPriceInRange } from '../utils/validation';
import { applyFilters, filtersFromParams } from '../utils/filters';
import { analyze, SEARCH_TRAITS, type TraitId } from '../utils/identity';
import {
  clean, getDB, nowIso, uid, update, useDB,
  type Concierge, type DB, type EventType, type L10n, type MemberListing, type MemberListingStatus, type NotifType, type User,
} from './db';

/* ------------------------------------------------------------------ listings */

const HIDDEN: MemberListingStatus[] = ['pending-review', 'rejected', 'suspended'];

function memberToPlate(m: MemberListing, owner?: User): PlateNumber {
  return {
    id: m.id, code: m.code, number: m.number, emirate: m.emirate, vehicle: m.vehicle, category: m.category, price: m.price,
    negotiable: m.negotiable,
    status: (HIDDEN.includes(m.status) ? 'pending-review' : m.status) as PlateNumber['status'],
    suspended: m.status === 'suspended' || m.status === 'rejected',
    featured: m.featured, verified: m.verified, ownerConsent: m.ownerConfirmed,
    addedAt: m.createdAt.slice(0, 10), updatedAt: m.updatedAt.slice(0, 10),
    description: { en: m.description, ar: m.description },
    source: 'member', ownerId: m.ownerId,
    sellerName: owner ? (owner.role === 'dealer' && owner.dealer?.company ? owner.dealer.company : owner.name) : undefined,
    sellerRole: owner?.role === 'dealer' ? 'dealer' : 'seller',
    sellerVerified: owner?.verification === 'verified',
    soldPrice: m.soldPrice ?? null, soldPriceDisclosed: !!m.soldPriceDisclosed,
  };
}

/** Every listing (sample + member) with admin overrides applied, including hidden ones. */
export function allListings(d: DB): PlateNumber[] {
  const sample = ALL_NUMBERS.map((n) => {
    const o = d.overrides[n.id];
    const base: PlateNumber = { ...n, source: 'sample', ownerId: null };
    if (!o) return base;
    return {
      ...base,
      status: o.status && !HIDDEN.includes(o.status) ? (o.status as PlateNumber['status']) : o.status ? 'pending-review' : base.status,
      suspended: o.status === 'suspended' || o.status === 'rejected',
      featured: o.featured ?? base.featured,
      price: o.price !== undefined ? o.price : base.price,
      soldPrice: o.soldPrice ?? null,
      soldPriceDisclosed: !!o.soldPriceDisclosed,
    };
  });
  const members = d.listings.map((m) => memberToPlate(m, d.users.find((u) => u.id === m.ownerId)));
  return [...members, ...sample];
}

export const isPublic = (n: PlateNumber) => n.status !== 'pending-review' && !n.suspended && n.ownerConsent;

export function publicListings(d: DB): PlateNumber[] { return allListings(d).filter(isPublic); }

export function useAllListings(): PlateNumber[] { return useDB(allListings); }
export function useListings(): PlateNumber[] { return useDB(publicListings); }

/** A listing is visible to everyone when public, and to its owner/admin otherwise. */
export function findListing(d: DB, id: string | undefined, viewer: User | null): PlateNumber | undefined {
  if (!id) return undefined;
  const n = allListings(d).find((x) => x.id === id.toLowerCase());
  if (!n) return undefined;
  if (isPublic(n)) return n;
  if (viewer && (viewer.role === 'admin' || (n.ownerId && viewer.id === n.ownerId))) return n;
  return undefined;
}

export const memberRef = (id: string) => id.toUpperCase();

/* ------------------------------------------------------------------ events */

export function track(type: EventType, data: { listingId?: string; query?: string } = {}) {
  update((d) => { d.events.push({ type, ...data, at: nowIso() }); });
}

export function recordView(userId: string | null, listingId: string) {
  update((d) => {
    d.events.push({ type: 'view', listingId, at: nowIso() });
    const k = userId ?? 'guest';
    d.recent[k] = [listingId, ...(d.recent[k] ?? []).filter((x) => x !== listingId)].slice(0, 12);
  });
}

export interface Stats { views: number; favorites: number; inquiries: number; offers: number }

export function statsFor(d: DB, listingId: string): Stats {
  return {
    views: d.events.filter((e) => e.type === 'view' && e.listingId === listingId).length,
    favorites: d.favorites.filter((f) => f.listingId === listingId).length,
    inquiries: d.inquiries.filter((i) => i.listingId === listingId).length,
    offers: d.offers.filter((o) => o.listingId === listingId).length,
  };
}

/** Popularity = real tracked activity on this site (views + favourites×3 + enquiries×5). */
export function popularity(d: DB): Record<string, number> {
  const p: Record<string, number> = {};
  for (const e of d.events) if (e.listingId && e.type === 'view') p[e.listingId] = (p[e.listingId] ?? 0) + 1;
  for (const f of d.favorites) p[f.listingId] = (p[f.listingId] ?? 0) + 3;
  for (const i of d.inquiries) p[i.listingId] = (p[i.listingId] ?? 0) + 5;
  return p;
}

/* ------------------------------------------------------------------ notifications */

const PREF: Record<NotifType, keyof User['prefs'] | null> = {
  match: 'newMatches', price: 'priceChanges', status: 'statusUpdates', inquiry: 'inquiries', offer: 'offers', auction: null, system: null,
};

export function pushNotif(d: DB, userId: string, type: NotifType, title: L10n, body: L10n, link: string) {
  const u = d.users.find((x) => x.id === userId);
  if (!u) return;
  const pref = PREF[type];
  if (pref && !u.prefs[pref]) return;
  d.notifications.push({ id: uid('n'), userId, type, title, body, link, read: false, at: nowIso() });
}

export function markRead(userId: string, id?: string) {
  update((d) => { d.notifications.forEach((n) => { if (n.userId === userId && (!id || n.id === id)) n.read = true; }); });
}

const label = (n: { code: string; number: string }) => `${n.code} ${n.number}`.trim();

/** Run every saved search with alerts on against one newly published listing. */
function runAlerts(d: DB, n: PlateNumber) {
  for (const s of d.savedSearches) {
    if (!s.alert || s.seen.includes(n.id) || s.userId === n.ownerId) continue;
    const f = filtersFromParams(new URLSearchParams(s.query), ALLOWED);
    if (applyFilters([n], f).length) {
      s.seen.push(n.id);
      pushNotif(d, s.userId, 'match',
        { en: `New match for “${s.name}”`, ar: `رقم جديد يطابق «${s.name}»` },
        { en: `${label(n)} was just published.`, ar: `تم نشر ${label(n)} الآن.` }, `/numbers/${n.id}`);
    }
  }
}

export const ALLOWED = { emirates: EMIRATES, categories: CATEGORIES, statuses: STATUSES, traits: SEARCH_TRAITS };

/* ------------------------------------------------------------------ favourites */

export function toggleFavorite(userId: string, listingId: string): boolean {
  let added = false;
  update((d) => {
    const i = d.favorites.findIndex((f) => f.userId === userId && f.listingId === listingId);
    if (i >= 0) d.favorites.splice(i, 1);
    else { d.favorites.push({ userId, listingId, at: nowIso() }); d.events.push({ type: 'favorite', listingId, at: nowIso() }); added = true; }
  });
  return added;
}

/* ------------------------------------------------------------------ member listings */

export interface ListingInput {
  code: string; number: string; emirate: EmirateId; vehicle?: VehicleType; category: CategoryId; price: number | null; negotiable: boolean; description: string; ownerConfirmed: boolean;
}

export const validNumber = (s: string) => /^[0-9]{1,5}$/.test(s);

/** `current` lets the owner edit an older listing whose unchanged code is not in the registry. */
export function sanitizeListing(i: ListingInput, current?: Pick<ListingInput, 'code' | 'emirate' | 'vehicle'>): ListingInput | null {
  // Validate the full value: never truncate a too-long code or number into a different, valid-looking plate.
  const code = clean(i.code, 20).toUpperCase().replace(/[^A-Z0-9]/g, '');
  const number = clean(i.number, 20).replace(/\D/g, '');
  if (!validNumber(number)) return null;
  if (!EMIRATES.includes(i.emirate) || !CATEGORIES.includes(i.category)) return null;
  const vehicle = vehicleOf(i);
  const unchanged = current?.code === code && current.emirate === i.emirate && vehicleOf(current) === vehicle;
  if (!unchanged && !isRegisteredCode(code, i.emirate, vehicle)) return null;
  const price = i.price === null ? null : Math.round(Number(i.price)); // null = price on request
  if (price !== null && !isPriceInRange(price)) return null;
  return { code, number, emirate: i.emirate, vehicle, category: i.category, price, negotiable: !!i.negotiable, description: clean(i.description, 800), ownerConfirmed: !!i.ownerConfirmed };
}

export function createListing(owner: User, input: ListingInput): MemberListing | null {
  const v = sanitizeListing(input);
  if (!v || !v.ownerConfirmed) return null;
  if (!(owner.role === 'seller' || owner.role === 'dealer' || owner.role === 'admin')) return null;
  const at = nowIso();
  const m: MemberListing = {
    id: uid('m'), ownerId: owner.id, ...v, status: 'pending-review', featured: false, verified: false,
    createdAt: at, updatedAt: at, priceHistory: [{ price: v.price, at }],
  };
  update((d) => {
    d.listings.unshift(m);
    d.users.filter((u) => u.role === 'admin').forEach((a) => pushNotif(d, a.id, 'system',
      { en: 'New listing to review', ar: 'إعلان جديد بانتظار المراجعة' },
      { en: `${label(m)} submitted by ${owner.name}.`, ar: `${label(m)} من ${owner.name}.` }, '/admin?tab=listings'));
  });
  return m;
}

/** Owner edits. Price changes notify everyone who saved the plate. The listing goes back to review only if the number or its photos changed. */
export function editListing(actor: User, id: string, patch: Partial<ListingInput>, photosChanged = false): boolean {
  const d0 = getDB();
  const m = d0.listings.find((x) => x.id === id);
  if (!m || !(actor.role === 'admin' || actor.id === m.ownerId)) return false;
  const v = sanitizeListing({ ...m, ...patch } as ListingInput, m);
  if (!v) return false;
  update((d) => {
    const x = d.listings.find((y) => y.id === id)!;
    const priceChanged = v.price !== x.price;
    const identityChanged = v.code !== x.code || v.number !== x.number || v.emirate !== x.emirate || vehicleOf(v) !== vehicleOf(x);
    Object.assign(x, v, { updatedAt: nowIso() });
    if (priceChanged) {
      x.priceHistory.push({ price: v.price, at: nowIso() });
      d.favorites.filter((f) => f.listingId === id).forEach((f) => pushNotif(d, f.userId, 'price',
        { en: `Price update: ${label(x)}`, ar: `تحديث السعر: ${label(x)}` },
        { en: `The asking price is now ${formatPriceInline(v.price, 'en')}.`, ar: `السعر المطلوب الآن ${formatPriceInline(v.price, 'ar')}.` }, `/numbers/${id}`));
    }
    if ((identityChanged || photosChanged) && actor.role !== 'admin') {
      x.status = 'pending-review';
      if (identityChanged) x.verified = false; // new photos do not undo a check of the plate itself
    }
  });
  return true;
}

export function ownerSetStatus(actor: User, id: string, status: 'available' | 'under-negotiation' | 'sold') {
  update((d) => {
    const x = d.listings.find((y) => y.id === id);
    if (!x || x.ownerId !== actor.id || HIDDEN.includes(x.status)) return;
    x.status = status; x.updatedAt = nowIso();
  });
}

export function deleteListing(actor: User, id: string) {
  update((d) => {
    const x = d.listings.find((y) => y.id === id);
    if (!x || !(actor.role === 'admin' || actor.id === x.ownerId)) return;
    d.listings = d.listings.filter((y) => y.id !== id);
    d.favorites = d.favorites.filter((f) => f.listingId !== id);
  });
  if (!getDB().listings.some((y) => y.id === id)) void deletePhotos(id);
}

/** Admin moderation — works for sample listings (via overrides) and member listings. */
export function adminSetListing(actor: User, id: string, patch: { status?: MemberListingStatus; featured?: boolean; verified?: boolean; price?: number | null; soldPrice?: number | null; soldPriceDisclosed?: boolean; adminNote?: string }) {
  if (actor.role !== 'admin') return;
  update((d) => {
    const m = d.listings.find((x) => x.id === id);
    const statusWord: Record<string, L10n> = {
      available: { en: 'approved and published', ar: 'تمت الموافقة عليه ونشره' },
      rejected: { en: 'not approved', ar: 'لم تتم الموافقة عليه' },
      suspended: { en: 'suspended', ar: 'تم إيقافه مؤقتاً' },
      sold: { en: 'marked as sold', ar: 'تم تحديده كمباع' },
      'under-negotiation': { en: 'marked under negotiation', ar: 'تم تحديده قيد التفاوض' },
      'pending-review': { en: 'returned to review', ar: 'أُعيد للمراجعة' },
    };
    if (m) {
      const wasHidden = HIDDEN.includes(m.status);
      Object.entries(patch).forEach(([k, v]) => { if (v !== undefined) (m as unknown as Record<string, unknown>)[k] = v; });
      if (patch.price !== undefined) m.priceHistory.push({ price: patch.price, at: nowIso() });
      m.updatedAt = nowIso();
      if (patch.status) {
        const w = statusWord[patch.status];
        if (w) pushNotif(d, m.ownerId, 'status', { en: `Listing ${label(m)} ${w.en}`, ar: `إعلان ${label(m)} ${w.ar}` },
          { en: patch.adminNote || 'See your dashboard for details.', ar: patch.adminNote || 'راجع لوحة التحكم للتفاصيل.' }, '/account?tab=listings');
        if (wasHidden && !HIDDEN.includes(patch.status)) {
          const plate = memberToPlate(m, d.users.find((u) => u.id === m.ownerId));
          if (plate.ownerConsent) runAlerts(d, plate);
        }
      }
    } else if (ALL_NUMBERS.some((n) => n.id === id)) {
      const o = (d.overrides[id] = { ...(d.overrides[id] ?? {}) });
      if (patch.status !== undefined) o.status = patch.status;
      if (patch.featured !== undefined) o.featured = patch.featured;
      if (patch.price !== undefined) o.price = patch.price;
      if (patch.soldPrice !== undefined) o.soldPrice = patch.soldPrice;
      if (patch.soldPriceDisclosed !== undefined) o.soldPriceDisclosed = patch.soldPriceDisclosed;
    }
  });
}

/* ------------------------------------------------------------------ enquiries & offers */

/** Short reference people can quote in a chat: ENQ-4F7K2A. */
export const enquiryRef = (id: string) => `ENQ-${id.slice(-6).toUpperCase()}`;

/**
 * Records an enquiry. `id` may be created beforehand so the WhatsApp text can carry the reference;
 * sending the same id twice updates the message instead of adding a second record.
 */
export function sendInquiry(n: PlateNumber, from: User | null, data: { name: string; phone: string; message: string; channel?: 'whatsapp' | 'form' }, id = uid('q')) {
  const known = getDB().inquiries.find((x) => x.id === id);
  if (known) {
    update((d) => { const q = d.inquiries.find((x) => x.id === id); if (q) q.message = clean(data.message, 800); });
    return known;
  }
  const inq = {
    id, channel: data.channel ?? 'form' as const, listingId: n.id, fromUserId: from?.id ?? null, toUserId: n.ownerId ?? null,
    name: clean(data.name, 80), phone: clean(data.phone, 20), message: clean(data.message, 800), status: 'new' as const, at: nowIso(),
  };
  update((d) => {
    d.inquiries.unshift(inq);
    d.events.push({ type: 'inquiry', listingId: n.id, at: nowIso() });
    if (n.ownerId) pushNotif(d, n.ownerId, 'inquiry', { en: `New enquiry: ${label(n)}`, ar: `استفسار جديد: ${label(n)}` },
      { en: `${inq.name || enquiryRef(id)}: ${inq.message.slice(0, 80)}`, ar: `${inq.name || enquiryRef(id)}: ${inq.message.slice(0, 80)}` }, '/account?tab=inquiries');
  });
  return inq;
}

export function setInquiryStatus(actor: User, id: string, status: 'new' | 'replied' | 'closed') {
  update((d) => {
    const q = d.inquiries.find((x) => x.id === id);
    if (q && (actor.role === 'admin' || q.toUserId === actor.id)) q.status = status;
  });
}

export function makeOffer(n: PlateNumber, buyer: User, amount: number, message: string): boolean {
  const a = Math.round(amount);
  if (!Number.isFinite(a) || a < 100 || a > 500_000_000) return false;
  if (n.ownerId && n.ownerId === buyer.id) return false;
  update((d) => {
    d.offers.unshift({ id: uid('o'), listingId: n.id, buyerId: buyer.id, sellerId: n.ownerId ?? null, amount: a, message: clean(message, 500), status: 'pending', at: nowIso(), updatedAt: nowIso() });
    d.events.push({ type: 'offer', listingId: n.id, at: nowIso() });
    if (n.ownerId) pushNotif(d, n.ownerId, 'offer', { en: `New offer on ${label(n)}`, ar: `عرض جديد على ${label(n)}` },
      { en: `AED ${a.toLocaleString('en-US')} from ${buyer.name}.`, ar: `${a.toLocaleString('en-US')} درهم من ${buyer.name}.` }, '/account?tab=offers');
  });
  return true;
}

export function respondOffer(actor: User, id: string, status: 'accepted' | 'declined' | 'withdrawn') {
  update((d) => {
    const o = d.offers.find((x) => x.id === id);
    if (!o || o.status !== 'pending') return;
    const isSeller = o.sellerId === actor.id || actor.role === 'admin';
    const isBuyer = o.buyerId === actor.id;
    if (status === 'withdrawn' ? !isBuyer : !isSeller) return;
    o.status = status; o.updatedAt = nowIso();
    if (status !== 'withdrawn') {
      const word = status === 'accepted' ? { en: 'accepted', ar: 'تم قبول' } : { en: 'declined', ar: 'تم رفض' };
      pushNotif(d, o.buyerId, 'offer', { en: `Your offer was ${word.en}`, ar: `${word.ar} عرضك` },
        { en: `AED ${o.amount.toLocaleString('en-US')} — next step: contact the seller and complete the transfer at the licensing authority.`, ar: `${o.amount.toLocaleString('en-US')} درهم — الخطوة التالية: التواصل مع البائع وإتمام نقل الملكية لدى جهة الترخيص.` }, `/numbers/${o.listingId}`);
    }
  });
}

/* ------------------------------------------------------------------ saved searches */

export function saveSearch(userId: string, name: string, query: string, alert: boolean) {
  const q = new URLSearchParams(query); q.delete('lang');
  update((d) => {
    const existingIds = publicListings(d).filter((n) => applyFilters([n], filtersFromParams(q, ALLOWED)).length).map((n) => n.id);
    d.savedSearches.unshift({ id: uid('s'), userId, name: clean(name, 60) || 'Search', query: q.toString(), alert, createdAt: nowIso(), seen: existingIds });
  });
}
export function removeSavedSearch(userId: string, id: string) {
  update((d) => { d.savedSearches = d.savedSearches.filter((s) => !(s.id === id && s.userId === userId)); });
}
export function toggleAlert(userId: string, id: string) {
  update((d) => { const s = d.savedSearches.find((x) => x.id === id && x.userId === userId); if (s) s.alert = !s.alert; });
}

/* ------------------------------------------------------------------ reports, concierge, verification, newsletter */

export function createReport(listingId: string, userId: string | null, reason: string, details: string) {
  const r = { id: uid('r'), listingId, userId, reason: clean(reason, 40), details: clean(details, 600), status: 'open' as const, at: nowIso() };
  update((d) => { d.reports.unshift(r); });
  return r;
}

export function createConcierge(c: Omit<Concierge, 'id' | 'status' | 'at'>) {
  const item: Concierge = {
    ...c, id: uid('c'), status: 'new', at: nowIso(),
    name: clean(c.name, 80), phone: clean(c.phone, 20), email: clean(c.email, 120), code: clean(c.code, 3).toUpperCase(),
    pattern: clean(c.pattern, 5).toUpperCase(), notes: clean(c.notes, 800),
  };
  update((d) => {
    d.concierge.unshift(item);
    d.users.filter((u) => u.role === 'admin').forEach((a) => pushNotif(d, a.id, 'system',
      { en: item.kind === 'valuation' ? 'New valuation request' : 'New concierge request', ar: item.kind === 'valuation' ? 'طلب تقييم جديد' : 'طلب بحث جديد عن رقم' },
      { en: `${item.name} · ${item.pattern || item.code || 'any'}`, ar: `${item.name} · ${item.pattern || item.code || 'أي رقم'}` }, '/admin?tab=concierge'));
  });
  return item;
}

export function requestVerification(user: User, type: 'ownership' | 'dealer' | 'identity', listingId: string | null, note: string) {
  update((d) => {
    d.verifications.unshift({ id: uid('v'), userId: user.id, type, listingId, note: clean(note, 500), status: 'pending', at: nowIso() });
    const u = d.users.find((x) => x.id === user.id);
    if (u && type !== 'ownership') u.verification = 'pending';
  });
}

export function decideVerification(actor: User, id: string, approve: boolean) {
  if (actor.role !== 'admin') return;
  update((d) => {
    const v = d.verifications.find((x) => x.id === id);
    if (!v) return;
    v.status = approve ? 'approved' : 'rejected';
    if (v.type === 'ownership' && v.listingId) {
      const m = d.listings.find((x) => x.id === v.listingId);
      if (m) m.verified = approve;
    } else {
      const u = d.users.find((x) => x.id === v.userId);
      if (u) u.verification = approve ? 'verified' : 'rejected';
    }
    pushNotif(d, v.userId, 'status', approve ? { en: 'Verification approved', ar: 'تمت الموافقة على التحقق' } : { en: 'Verification not approved', ar: 'لم تتم الموافقة على التحقق' },
      { en: 'See your dashboard for details.', ar: 'راجع لوحة التحكم للتفاصيل.' }, '/account?tab=verification');
  });
}

export function subscribeNewsletter(email: string): boolean {
  const e = clean(email, 120).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)) return false;
  update((d) => { if (!d.newsletter.some((x) => x.email === e)) d.newsletter.push({ email: e, at: nowIso() }); });
  return true;
}

export function adminSetUser(actor: User, id: string, patch: { active?: boolean; role?: User['role'] }) {
  if (actor.role !== 'admin' || actor.id === id) return; // admins cannot lock themselves out
  update((d) => { const u = d.users.find((x) => x.id === id); if (u) Object.assign(u, patch); });
}

/* ------------------------------------------------------------------ valuation */

export type Confidence = 'none' | 'low' | 'medium';
export interface Valuation {
  traits: TraitId[];
  comparables: PlateNumber[];
  low: number | null; mid: number | null; high: number | null;
  confidence: Confidence;
  transactionsUsed: number; // verified sale prices used (only disclosed, real sales)
}

/** Disclosed sale price, else the asking price; null when the price is on request. */
const knownPrice = (n: PlateNumber) => (n.status === 'sold' && n.soldPriceDisclosed && n.soldPrice ? n.soldPrice : n.price);

/**
 * Indicative valuation from COMPARABLE ASKING PRICES on this platform, plus disclosed sale prices
 * when they exist. Never invents prices. Fewer than 3 comparables → low confidence; none → unavailable.
 */
export function valuate(all: PlateNumber[], emirate: EmirateId, code: string, number: string): Valuation {
  const traits = analyze(number);
  const comps = all
    .filter((n) => vehicleOf(n) === 'car' && knownPrice(n) != null && n.number.length === number.length && !(n.code === code && n.number === number && n.emirate === emirate))
    .map((n) => {
      const tr = analyze(n.number);
      const shared = traits.filter((x) => tr.includes(x) && x !== 'unique').length;
      const score = shared * 2 + (n.emirate === emirate ? 2 : 0) + (n.code.length === code.length ? 1 : 0);
      return { n, score, shared };
    })
    .filter((x) => x.shared > 0 || (traits.includes('unique') && analyze(x.n.number).includes('unique')))
    .sort((a, b) => b.score - a.score)
    .slice(0, 8)
    .map((x) => x.n);
  const prices = comps.map((n) => knownPrice(n)!).sort((a, b) => a - b);
  const tx = comps.filter((n) => n.status === 'sold' && n.soldPriceDisclosed && n.soldPrice).length;
  if (!prices.length) return { traits, comparables: [], low: null, mid: null, high: null, confidence: 'none', transactionsUsed: 0 };
  const q = (p: number) => prices[Math.min(prices.length - 1, Math.max(0, Math.round(p * (prices.length - 1))))];
  return {
    traits, comparables: comps, low: q(0.25), mid: q(0.5), high: q(0.75),
    confidence: prices.length >= 5 && tx >= 2 ? 'medium' : 'low', transactionsUsed: tx,
  };
}

/* ------------------------------------------------------------------ hooks */

export function useFavorites(userId: string | undefined) {
  const favs = useDB((d) => d.favorites);
  return useMemo(() => new Set(favs.filter((f) => f.userId === userId).map((f) => f.listingId)), [favs, userId]);
}

export function useUnread(userId: string | undefined) {
  const n = useDB((d) => d.notifications);
  return useMemo(() => n.filter((x) => x.userId === userId && !x.read).length, [n, userId]);
}

/* ------------------------------------------------------------------ compare (max 3, this device) */

export const COMPARE_MAX = 3;
export function toggleCompare(id: string): 'added' | 'removed' | 'full' {
  let r: 'added' | 'removed' | 'full' = 'added';
  update((d) => {
    if (d.compare.includes(id)) { d.compare = d.compare.filter((x) => x !== id); r = 'removed'; }
    else if (d.compare.length >= COMPARE_MAX) r = 'full';
    else d.compare.push(id);
  });
  return r;
}
export function clearCompare() { update((d) => { d.compare = []; }); }
