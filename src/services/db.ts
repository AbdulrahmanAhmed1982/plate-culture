/**
 * PLATE CULTURE — local data layer ("free local mode").
 *
 * Every account, listing, favourite, enquiry, offer, request and event is stored in ONE
 * versioned JSON document in the visitor's browser (localStorage). Nothing leaves the device.
 *
 * All UI code goes through this module (and services/market.ts / services/auth.tsx), so it can
 * later be swapped for a real backend (Supabase, Cloudflare D1, own API…) without rewriting pages.
 * See docs/ARCHITECTURE.md.
 */
import { useMemo, useSyncExternalStore } from 'react';
import type { CategoryId, EmirateId, ListingStatus, VehicleType } from '../data/types';

export type Role = 'buyer' | 'seller' | 'dealer' | 'admin';
export type VerifStatus = 'none' | 'pending' | 'verified' | 'rejected';

export interface User {
  id: string;
  email: string;
  name: string;
  phone: string;
  role: Role;
  passHash: string;
  salt: string;
  active: boolean;
  createdAt: string;
  verification: VerifStatus;
  dealer?: { company: string; tradeLicenceRef: string; about: string; emirate: EmirateId | '' };
  prefs: { newMatches: boolean; priceChanges: boolean; statusUpdates: boolean; inquiries: boolean; offers: boolean };
}

export type MemberListingStatus = ListingStatus | 'rejected' | 'suspended';

/** A listing created by a registered seller/dealer (sample listings live in src/data/numbers.json). */
export interface MemberListing {
  id: string;             // "m-xxxx"
  ownerId: string;
  code: string;
  number: string;
  emirate: EmirateId;
  vehicle?: VehicleType; // missing = car
  category: CategoryId;
  price: number | null; // null = price on request
  negotiable: boolean;
  description: string;
  status: MemberListingStatus;
  featured: boolean;
  verified: boolean;
  ownerConfirmed: boolean; // owner declared ownership / authority to sell
  createdAt: string;
  updatedAt: string;
  priceHistory: { price: number | null; at: string }[];
  soldPrice?: number | null;
  soldPriceDisclosed?: boolean;
  adminNote?: string;
}

/** Admin changes applied on top of the static sample listings. */
export interface ListingOverride {
  status?: MemberListingStatus;
  featured?: boolean;
  price?: number | null;
  soldPrice?: number | null;
  soldPriceDisclosed?: boolean;
}

export interface Favorite { userId: string; listingId: string; at: string }
export interface SavedSearch { id: string; userId: string; name: string; query: string; alert: boolean; createdAt: string; seen: string[] }
export type NotifType = 'match' | 'price' | 'status' | 'inquiry' | 'offer' | 'system';
export type L10n = { en: string; ar: string };
export interface Notification { id: string; userId: string; type: NotifType; title: L10n; body: L10n; link: string; read: boolean; at: string }
export interface Inquiry { id: string; listingId: string; fromUserId: string | null; toUserId: string | null; name: string; phone: string; message: string; status: 'new' | 'replied' | 'closed'; at: string; /** missing = sent with the form */ channel?: 'whatsapp' | 'form' }
export interface Offer { id: string; listingId: string; buyerId: string; sellerId: string | null; amount: number; message: string; status: 'pending' | 'accepted' | 'declined' | 'withdrawn'; at: string; updatedAt: string }
export interface Report { id: string; listingId: string; userId: string | null; reason: string; details: string; status: 'open' | 'reviewed' | 'dismissed'; at: string }
export interface Concierge {
  id: string; userId: string | null; kind: 'find' | 'valuation';
  name: string; phone: string; email: string;
  emirate: EmirateId | 'any'; code: string; pattern: string;
  budgetMin: number | null; budgetMax: number | null; notes: string;
  status: 'new' | 'in-progress' | 'closed'; at: string;
}
export interface Verification { id: string; userId: string; type: 'ownership' | 'dealer' | 'identity'; listingId: string | null; note: string; status: 'pending' | 'approved' | 'rejected'; at: string }
export type EventType = 'view' | 'favorite' | 'search' | 'inquiry' | 'offer';
export interface TrackEvent { type: EventType; listingId?: string; query?: string; at: string }

export interface DB {
  v: 1;
  users: User[];
  listings: MemberListing[];
  overrides: Record<string, ListingOverride>;
  favorites: Favorite[];
  savedSearches: SavedSearch[];
  notifications: Notification[];
  inquiries: Inquiry[];
  offers: Offer[];
  reports: Report[];
  concierge: Concierge[];
  verifications: Verification[];
  events: TrackEvent[];
  newsletter: { email: string; at: string }[];
  recent: Record<string, string[]>; // userId or "guest" → listing ids
  compare: string[];                 // up to 3 listing ids (this device)
}

const KEY = 'pc.db.v1';
const EMPTY: DB = {
  v: 1, users: [], listings: [], overrides: {}, favorites: [], savedSearches: [], notifications: [], inquiries: [],
  offers: [], reports: [], concierge: [], verifications: [], events: [], newsletter: [], recent: {}, compare: [],
};

const hasStorage = () => typeof localStorage !== 'undefined';

function load(): DB {
  if (!hasStorage()) return structuredClone(EMPTY);
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return structuredClone(EMPTY);
    const parsed = JSON.parse(raw);
    return { ...structuredClone(EMPTY), ...parsed };
  } catch {
    return structuredClone(EMPTY);
  }
}

let state: DB = load();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) { state = load(); emit(); }
  });
}

export function getDB(): DB { return state; }

/** Immutable update: the recipe receives a draft copy; the new state is persisted and broadcast. */
export function update(recipe: (d: DB) => void): void {
  const draft = structuredClone(state);
  recipe(draft);
  // Keep the event log bounded.
  if (draft.events.length > 5000) draft.events = draft.events.slice(-5000);
  if (draft.notifications.length > 2000) draft.notifications = draft.notifications.slice(-2000);
  state = draft;
  if (hasStorage()) {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* quota: keep in memory */ }
  }
  emit();
}

export function subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l); }; }

/** React hook: re-renders when the store changes. Select a slice to keep components lean. */
export function useDB<T>(select: (d: DB) => T): T {
  const snap = useSyncExternalStore(subscribe, getDB, () => EMPTY);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => select(snap), [snap]);
}

export function resetDB() { update((d) => { Object.assign(d, structuredClone(EMPTY)); }); }

export const uid = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export const nowIso = () => new Date().toISOString();

/** Basic text hygiene for anything a user types: trims, strips control chars, caps length. */
export function clean(s: unknown, max = 500): string {
  return String(s ?? '')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, max);
}

/** For tests only. */
export function __setState(d: DB) { state = d; emit(); }
export const __EMPTY = EMPTY;
