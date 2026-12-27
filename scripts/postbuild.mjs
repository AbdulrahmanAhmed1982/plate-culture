/**
 * Post-build step (runs after `vite build`):
 *  1. Writes a real HTML file for every route (dist/numbers/pc-001/index.html, …) with its own
 *     <title>, meta description, canonical and Open Graph tags, so every page is directly
 *     linkable and indexable on static hosts such as GitHub Pages.
 *  2. Generates sitemap.xml and robots.txt.
 *  3. Writes 404.html (SPA fallback for unknown URLs).
 *
 * Env: SITE_URL (e.g. https://plateculture.ae) and BASE_PATH (e.g. /plate-culture/).
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const SITE_URL = (process.env.SITE_URL || process.env.VITE_SITE_URL || 'https://example.com').replace(/\/$/, '').toLowerCase();
const BASE = (process.env.BASE_PATH || '/').replace(/\/?$/, '/');
const abs = (p) => `${SITE_URL}${BASE.replace(/\/$/, '')}${p}`;

const { default: ar } = await import('../src/i18n/ar.ts');
const { default: en } = await import('../src/i18n/en.ts');
const { default: pa } = await import('../src/i18n/pro-ar.ts');
const { default: aa } = await import('../src/i18n/auc-ar.ts');
const { SAMPLE_AUCTIONS } = await import('../src/data/auctions.ts');
const { ARTICLES } = await import('../src/data/insights.ts');
const { numbers: allNumbers } = JSON.parse(readFileSync(join(root, 'src/data/numbers.json'), 'utf8'));
// Never pre-render (or list in the sitemap) listings that are pending review or lack owner consent.
const numbers = allNumbers.filter((n) => n.status !== 'pending-review' && n.ownerConsent);

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const fmt = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? `{${k}}`);
const price = (n) => n == null ? 'عند الطلب' : `${new Intl.NumberFormat('en-US').format(n)} درهم`;

const pages = [
  { path: '/', m: ar.meta.home, priority: '1.0' },
  { path: '/numbers', m: ar.meta.numbers, priority: '0.9' },
  { path: '/auctions', m: { title: `${aa.title} | PLATE CULTURE`, desc: aa.lead }, priority: '0.9' },
  { path: '/wanted', m: ar.meta.wanted, priority: '0.8' },
  { path: '/wanted/new', m: ar.meta.wantedNew, priority: '0.6' },
  { path: '/matching', m: ar.meta.matching, priority: '0.7' },
  { path: '/studio', m: ar.meta.studio, priority: '0.7' },
  { path: '/list-your-number', m: ar.meta.list, priority: '0.7' },
  { path: '/how-it-works', m: ar.meta.how, priority: '0.6' },
  { path: '/about', m: ar.meta.about, priority: '0.5' },
  { path: '/contact', m: ar.meta.contact, priority: '0.6' },
  { path: '/legal', m: ar.meta.legal, priority: '0.3' },
  { path: '/privacy', m: ar.meta.privacy, priority: '0.3' },
  { path: '/terms', m: ar.meta.terms, priority: '0.3' },
  // v1.0 marketplace pages
  { path: '/find-my-number', m: { title: `${pa.nav.find} | PLATE CULTURE`, desc: pa.concierge.lead || pa.concierge.title }, priority: '0.7' },
  { path: '/valuation', m: { title: `${pa.valuation.title} | PLATE CULTURE`, desc: pa.valuation.lead }, priority: '0.6' },
  { path: '/compare', m: { title: `${pa.compare.title} | PLATE CULTURE`, desc: pa.compare.lead }, priority: '0.4' },
  { path: '/sold', m: { title: `${pa.sold.title} | PLATE CULTURE`, desc: pa.sold.lead }, priority: '0.5' },
  { path: '/insights', m: { title: `${pa.insights.title} | PLATE CULTURE`, desc: pa.insights.lead }, priority: '0.6' },
  ...ARTICLES.map((a) => ({ path: `/insights/${a.slug}`, m: { title: `${a.title.ar} | PLATE CULTURE`, desc: a.excerpt.ar }, priority: '0.5' })),
  { path: '/faq', m: { title: `${pa.faq.title} | PLATE CULTURE`, desc: pa.faq.title }, priority: '0.5' },
  { path: '/seller-guidelines', m: { title: `${pa.guidelines.title} | PLATE CULTURE`, desc: pa.guidelines.lead }, priority: '0.4' },
  ...numbers.map((n) => {
    const plate = `${n.code} ${n.number}`;
    return {
      path: `/numbers/${n.id}`, priority: '0.8', lastmod: n.updatedAt,
      m: {
        title: fmt(ar.meta.number.title, { plate, emirate: ar.emirates[n.emirate] }),
        desc: fmt(ar.meta.number.desc, { plate, emirate: ar.emirates[n.emirate], category: ar.categories[n.category], price: price(n.price) }),
      },
      enTitle: fmt(en.meta.number.title, { plate, emirate: en.emirates[n.emirate] }),
    };
  }),
];

const template = readFileSync(join(dist, 'index.html'), 'utf8');

function head({ path, m }, { noindex = false } = {}) {
  const url = abs(path);
  return [
    `<title>${esc(m.title)}</title>`,
    `<meta name="description" content="${esc(m.desc)}" />`,
    `<meta name="robots" content="${noindex ? 'noindex, nofollow' : 'index, follow'}" />`,
    `<link rel="canonical" href="${esc(url)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="PLATE CULTURE" />`,
    `<meta property="og:locale" content="ar_AE" />`,
    `<meta property="og:locale:alternate" content="en_AE" />`,
    `<meta property="og:title" content="${esc(m.title)}" />`,
    `<meta property="og:description" content="${esc(m.desc)}" />`,
    `<meta property="og:url" content="${esc(url)}" />`,
    `<meta property="og:image" content="${esc(abs('/og-image.png'))}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
  ].join('\n    ');
}

const render = (page, opts) => template.replace(/<!--SEO-->[\s\S]*?<!--\/SEO-->/, head(page, opts));

for (const page of pages) {
  const out = page.path === '/' ? join(dist, 'index.html') : join(dist, page.path, 'index.html');
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, render(page));
}
writeFileSync(join(dist, '404.html'), render({ path: '/404', m: ar.meta.notFound }, { noindex: true }));
mkdirSync(join(dist, 'demo/submissions'), { recursive: true });
writeFileSync(join(dist, 'demo/submissions/index.html'), render({ path: '/demo/submissions', m: ar.meta.submissions }, { noindex: true }));

// Sample auctions: deep links work, but trial auctions are never indexed.
for (const s of SAMPLE_AUCTIONS) {
  const n = allNumbers.find((x) => x.id === s.plateId);
  mkdirSync(join(dist, 'auctions', s.id), { recursive: true });
  writeFileSync(join(dist, 'auctions', s.id, 'index.html'), render({ path: `/auctions/${s.id}`, m: { title: `${aa.types[s.type]} · ${n.code} ${n.number} | PLATE CULTURE`, desc: aa.demo } }, { noindex: true }));
}

// Account, auth and admin pages: real HTML so deep links work, but never indexed or in the sitemap.
for (const [path, title] of [['/login', pa.nav.login], ['/register', pa.nav.register], ['/account', pa.nav.account], ['/enquiries', 'استفساراتي'], ['/admin', pa.nav.admin], ['/admin/setup', pa.nav.admin]]) {
  mkdirSync(join(dist, path), { recursive: true });
  writeFileSync(join(dist, path, 'index.html'), render({ path, m: { title: `${title} | PLATE CULTURE`, desc: title } }, { noindex: true }));
}

const today = new Date().toISOString().slice(0, 10);
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map((p) => `  <url><loc>${abs(p.path)}</loc><lastmod>${p.lastmod || today}</lastmod><priority>${p.priority}</priority></url>`).join('\n')}
</urlset>
`;
writeFileSync(join(dist, 'sitemap.xml'), sitemap);
writeFileSync(join(dist, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: ${BASE}demo/\nDisallow: ${BASE}account\nDisallow: ${BASE}admin\n\nSitemap: ${abs('/sitemap.xml')}\n`);
writeFileSync(join(dist, '.nojekyll'), '');

console.log(`postbuild: ${pages.length} pages pre-rendered, sitemap.xml, robots.txt, 404.html  (SITE_URL=${SITE_URL}, BASE=${BASE})`);
