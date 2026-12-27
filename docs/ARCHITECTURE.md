# PLATE CULTURE — Architecture (v1.0)

## Overview

A static single-page app (React 18 + Vite 5 + TypeScript + React Router 6), hosted for free on GitHub Pages.
Every route is also pre-rendered as its own HTML file at build time (`scripts/postbuild.mjs`) for SEO and deep links.

```
src/
  services/
    db.ts        ← the ONE data layer (swap this to move to a real backend)
    auth.tsx     ← accounts, sessions, roles, permission matrix (`can`)
    market.ts    ← marketplace logic: listings, moderation, favourites, offers, enquiries,
                   saved searches + alerts, notifications, reports, concierge, verification,
                   indicative valuation, analytics events
  pages/         ← Home, Numbers, NumberDetail, Account (lazy), Admin (lazy), Auth, Content (+ v0.2 pages)
  components/    ← Header, Footer, NumberCard, Plate, PlateDesigner, SmartSearch, HeroScene, CompareBar, …
  i18n/          ← ar.ts/en.ts (v0.2 strings) + pro-ar.ts/pro-en.ts (v1.0 strings); same keys enforced by tests
  styles/        ← tokens.css (design tokens) → base/components/pages/features → premium.css + market.css
  data/          ← numbers.json (sample listings), wanted.json, insights.ts (editorial guides)
```

## Data layer — "free local mode"

Decision (2026-12-20, project owner): accounts, listings and the admin dashboard run **on the visitor's device**
(browser `localStorage`) until a backend is approved. No server, no database bill, no third-party service.

- `auctions.ts` holds every auction rule (see `docs/AUCTIONS.md`); collections: auctions, bids, auctionEntries, rewards.
- `db.ts` keeps one versioned JSON document under `pc.db.v1` with collections: users, listings, overrides,
  favorites, savedSearches, notifications, inquiries, offers, reports, concierge, verifications, events,
  newsletter, recent, compare.
- Components read through `useDB(selector)` (React `useSyncExternalStore`) and write only through functions in
  `market.ts` / `auth.tsx`, which validate and sanitise every input (`clean()`, `sanitizeListing()`).
- Sample listings (`numbers.json`) are read-only; admin actions on them are stored as `overrides`.
- Tabs stay in sync via the `storage` event.

### What this means in practice

| Works now | Limitation of local mode |
|---|---|
| Register / login / logout, 3 public roles + admin | An account exists only in the browser where it was created |
| Seller submits listing → admin approves → it appears in the catalogue | Only on that same device/browser |
| Favourites, saved searches, alerts, offers, enquiries, notifications | Other visitors don't see them |
| Admin KPIs & reports computed from real recorded events | They count activity on this device only |

The UI says this openly (auth pages, newsletter, account pages). Nothing is presented as a live multi-user marketplace.

## Security in local mode

- Passwords: PBKDF2-SHA256, 150,000 iterations, random 16-byte salt (WebCrypto). Never stored in plain text.
- Sessions: 7 days, stored as `pc.session.v1`; 5 failed logins → temporary lockout.
- Roles: `buyer`, `seller`, `dealer`, `admin`. Permission matrix `can.sell / can.bulk / can.admin / can.editListing`
  enforced in the service layer (not only by hiding buttons) and by the route `Guard`.
- Admin: the first admin is created at `/admin/setup`, which closes permanently once an admin exists on the device.
  An admin cannot demote or deactivate themselves.
- Inputs: control characters and `<>` stripped, lengths capped, numbers/codes validated before saving.
- No API keys or secrets in the frontend. No ID uploads.
- **Honest limit:** anything in a browser can be edited by that browser's owner. Local mode is a working demo of the
  product, not a secure multi-user system. Real moderation needs the backend below.

## Moving to a real backend (needs approval — may cost money)

Replace the internals of `db.ts` (and the hashing/session part of `auth.tsx`) with API calls; pages don't change.

1. Pick a backend (options and costs in `docs/V1-REPORT.md`): Supabase (Postgres + Auth + row-level security) or
   Cloudflare Workers + D1.
2. Tables map 1:1 to the `DB` collections. Enforce the same rules server-side: `listings.status` changes only by admin,
   owners edit only their rows, offers visible to buyer + seller only.
3. Move auth to the provider's auth (email verification, password reset) — never keep password hashing in the browser.
4. Move notifications to the server (and optionally email).
5. Migrate: there is no shared data to migrate today (each device holds its own demo data).

## Animation & performance

- framer-motion via `LazyMotion` + `domAnimation` (small feature bundle), `MotionConfig reducedMotion="user"`
  so `prefers-reduced-motion` disables movement.
- Account and Admin are lazy-loaded; React and framer-motion are split into long-cached vendor chunks.
- Fonts are self-hosted (@fontsource) — no Google Fonts request.
