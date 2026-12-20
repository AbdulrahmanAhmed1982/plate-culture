# PLATE CULTURE v1.0 — Implementation report

**Date:** 20 December 2026 · **Branch:** `claude/project-thread-3ifn5c` · **Storage mode:** free local mode (owner's decision, 20 Dec 2026)

> **ملخص بالعربية:** تحوّل الموقع من واجهة عرض إلى سوق متكامل للوحات: تصميم فاخر جديد (كحلي وذهبي)، صفحة رئيسية من 11 قسماً، بحث ذكي (يبدأ بـ / ينتهي بـ / يحتوي)، مفضلة ومقارنة حتى 3 لوحات، تقييم استرشادي مبني على أسعار حقيقية فقط، طلب «اعثر على رقمي»، حسابات مشتري وبائع ومعرض، ولوحة إدارة كاملة (موافقة، رفض، إيقاف، تحديد كمباع، تمييز، توثيق، مستخدمون، تقارير). كل ذلك يعمل مجاناً على جهاز الزائر (الوضع المحلي) دون أي خدمة مدفوعة، وجميع البيانات ما زالت تجريبية. الخطوة التالية للإطلاق الحقيقي: خادم بيانات مشترك (يحتاج موافقتك، والتكاليف أدناه).

---

## 1. What already existed (v0.2, kept)

Bilingual AR/EN site (Arabic default, RTL), catalogue with filters and pattern search (`77??`, `ABAB`), number detail
pages with trust panel and share card, Wanted board and request form, Smart Matching, Plate Studio (PNG export),
owner listing form, contact form, privacy/terms/legal pages, demo submissions viewer, SEO pre-rendering, sitemap,
GitHub Pages auto-deploy. **All of it still works** — the 179 v0.2 browser checks still pass inside the new suite.

## 2. What was improved

| Area | Change |
|---|---|
| Design system | New palette (Midnight Navy #101827, Deep Navy #172338, Champagne Gold #C8A66A, Premium Gold #D7B77B, Warm White #F8F7F4, Light Grey #E9EAEC, Charcoal #262A30), Cormorant Garamond display font (EN) + IBM Plex Sans Arabic, larger container, refined cards/buttons |
| Motion | framer-motion (lazy feature bundle); reveal-on-scroll, staggered cards, plate entrance; **respects prefers-reduced-motion** |
| Header | New nav (Home, Explore Plates, Sell Your Plate, Find My Number, Plate Valuation, How It Works, About Us) + "More" menu, search overlay, language switch, login/register or user menu with unread dot, sticky, transparent over hero, mobile drawer |
| Footer | Newsletter + marketplace / company / support / legal columns (FAQ, Terms, Privacy, Disclaimer, Seller Guidelines) |
| Catalogue | Grid/list toggle, starts-with / ends-with / contains filters, popularity sort (from real views/favourites/enquiries), load-more (12 per page), save search, URL-synced state |
| Number cards | Favourite button, View Details, Contact Seller, Compare, seller tag; sold price shown only when disclosed |
| Detail page | Seller panel, listing date, code, pattern, real view count, price history, Make an offer, Send enquiry, favourite, compare, share, similar plates, report, disclaimer |
| Sell page | "Sell from your account" path added; the original form is kept |
| Bug fixed | A 6-digit number typed into a listing used to be silently cut to 5 digits (a different plate). It is now rejected. |

## 3. What is new

- **Homepage (11 sections):** sticky nav · hero "Not Just a Number. A Statement of Distinction." with an original SVG night scene · smart search (emirate, category, code, digits, exact/starts/ends/contains, price range) · featured plates with sorting · 8 categories · Draw Your Plate with the required licensing disclaimer · Find My Dream Number concierge form · Why Plate Culture (only implemented features) · 3 journeys (buy/sell/find) · insights (4 editorial guides, no statistics) · newsletter + footer.
- **New pages:** `/find-my-number`, `/valuation`, `/compare`, `/sold`, `/insights` (+ 4 articles), `/faq`, `/seller-guidelines`, `/login`, `/register`, `/account`, `/admin`, `/admin/setup`.
- **Accounts:** buyer, owner/seller, dealer (+ admin). Browsing never requires registration.
  - Buyer: overview, wishlist, saved searches with alerts, notifications, enquiries, offers, recently viewed, profile, notification preferences.
  - Seller: + my listings (edit, status, delete), add listing, performance analytics, verification requests.
  - Dealer: + bulk listings (CSV paste), dealer profile, subscription plans (**designed, disabled — no payments**).
  - Role permissions are enforced in the service layer and by route guards, not only hidden in the UI.
- **Admin dashboard:** 12 KPIs from real recorded data; listing moderation (approve, reject, edit price, suspend, restore, mark sold with optional disclosed price, feature, verify, view seller); users (search, change role, activate/deactivate); verification queue; concierge requests; enquiries; reports; analytics (top searches, emirates, categories, 14-day enquiries chart, listing & dealer performance, CSV export); newsletter list.
- **Notifications:** new matches for saved searches, price changes on favourites, listing status changes, enquiries, offers — each can be switched off in preferences.
- **Indicative valuation:** a range built only from comparable asking prices on the platform (plus disclosed real sale prices when any exist), with a confidence label (none/low/medium). It never invents prices and says so.
- **Compare:** up to 3 plates side by side, floating compare bar.

## 4. What is incomplete / honest limits

1. **Free local mode:** accounts, listings, offers and admin data live in the visitor's browser. A seller's listing is visible to an admin only on the same device. This is a working product demo, not yet a shared marketplace. → Needs a backend (section 9).
2. No email verification or password reset (needs a backend + email service).
3. All listings are still demo data; `demoMode` stays on. Real WhatsApp number, email and social links are still placeholders/empty by design.
4. Verification is an admin decision on a request; no documents are uploaded (by your rule — no ID uploads).
5. Subscription plans are design-only; no payment provider is connected.
6. Reference audit limits: zzplate.com is a JavaScript app whose content could not be read (metadata only); Emirates Auction showed only its labels (Online Bidding / Buy Now / Get Notified / Request Plate); x1971.ae's Draw Your Plate exists but its details weren't visible. Nothing was copied from any reference site.
7. Legal review per emirate still needed before public launch.

## 5. Architecture

See `docs/ARCHITECTURE.md`. In short: React 18 + Vite 5 + TypeScript SPA; one data layer (`src/services/db.ts`)
behind marketplace logic (`market.ts`) and auth (`auth.tsx`); swap `db.ts` internals to move to a real backend
without touching pages. Account and Admin are lazy-loaded; React and framer-motion are separate cached chunks.

## 6. Database & authentication status

| | Status |
|---|---|
| Database | Browser localStorage, one versioned document (`pc.db.v1`). No server database. |
| Passwords | PBKDF2-SHA256, 150k iterations, random salt; never stored in plain text |
| Sessions | 7 days; 5 wrong passwords → 5-minute lockout |
| Admin | First admin created at `/admin/setup`; page closes once an admin exists |
| Secrets in frontend | None |

## 7. Test results (20 Dec 2026)

- `npm test` — **46/46** unit tests (23 existing + 23 new: roles/permissions, listing lifecycle, moderation, alerts, offers, compare limit, valuation never inventing data, new filters, AR/EN key parity, sanitising).
- `npm run e2e` — **271/271** browser checks (headless Chrome, desktop/tablet/mobile × AR/EN). Covers every page rendering with correct direction and no horizontal overflow or console errors, the full marketplace flow (admin setup → buyer denied admin → seller registers and lists → listing hidden → admin approves → listing public → buyer favourites and offers → seller accepts and is notified), weak/wrong password rejection, valuation, concierge, compare, load-more, smart search, plus all v0.2 checks and an internal-link crawl.
- `tsc -b` clean; production build with no size warnings.

## 8. Hosting & deployment

Unchanged and free: GitHub Pages, auto-deployed by GitHub Actions on every push to `main` (tests run first).
**Merging the pull request publishes v1.0 to the live site.** Account/admin pages are pre-rendered as `noindex` and excluded from the sitemap and robots.

## 9. Optional paid services (NOT activated — need your approval)

Prices checked 20 Dec 2026 on the providers' pages; confirm before buying.

| Need | Option | Free tier | Paid from |
|---|---|---|---|
| Shared database + real accounts (makes it a real marketplace) | Supabase (Postgres + Auth) | Free project (limits, pauses when idle) | Pro **$25/month** |
| …or | Cloudflare Workers + D1 | Free plan (100k requests/day) | Workers Paid **$5/month** minimum |
| Emails (verification, password reset, alerts) | Resend | 3,000 emails/month (100/day) | Pro **$20/month** (50k emails) |
| Own domain (e.g. plateculture.ae) | .ae registrar | — | roughly AED 100–200/year, varies by registrar |
| WhatsApp Business API (automated messages) | Meta via a provider | — | per-conversation fees; a plain wa.me link stays free |
| Payments for dealer plans | Stripe / local gateway | — | % per transaction — only if you decide to charge |

Recommended order when ready: domain → shared backend (Supabase free tier first) → email → only then consider plans.
