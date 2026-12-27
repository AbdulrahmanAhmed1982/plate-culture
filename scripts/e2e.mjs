/**
 * End-to-end browser test (headless Chrome via puppeteer-core).
 * Usage:  npm run build && npx vite preview --port 4173   (in another terminal)
 *         CHROME_PATH=/path/to/chrome npm run e2e
 * Writes a JSON report to .e2e/report.json and screenshots to .e2e/shots/.
 */
import puppeteer from 'puppeteer-core';
import { mkdirSync, writeFileSync, readdirSync, statSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const BASE = process.env.E2E_URL || 'http://localhost:4173';
const P = new URL(BASE).pathname.replace(/\/$/, ''); // base path when testing a deployed sub-folder site
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';
mkdirSync('.e2e/shots', { recursive: true });

const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok: !!ok, detail: String(detail) }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-gpu', ...(process.env.E2E_PROXY ? ['--proxy-server=' + process.env.E2E_PROXY] : [])] });
const VIEWPORTS = {
  mobile: { width: 375, height: 812, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  tablet: { width: 820, height: 1180, isMobile: true, hasTouch: true },
  desktop: { width: 1440, height: 900 },
};

async function newPage(vp = 'desktop', from = browser) {
  const ctx = await from.createBrowserContext();
  const page = await ctx.newPage();
  await page.setViewport(VIEWPORTS[vp]);
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && page.errors.push(m.text()));
  page.on('requestfailed', (r) => { if (!r.url().startsWith('https://wa.me')) page.errors.push('requestfailed ' + r.url()); });
  return page;
}
const go = (page, path) => page.goto(BASE + path, { waitUntil: 'networkidle0' });
const text = (page, sel) => page.$eval(sel, (e) => e.textContent.trim());
const retype = async (page, sel, val) => { await page.$eval(sel, (e) => { e.focus(); e.select(); }); await page.keyboard.press('Backspace'); await page.type(sel, val); };
const tap = (page, sel) => page.$eval(sel, (e) => e.click());
// Signed-in pages: list the path × width pairs where the page is wider than the screen. Restores the desktop size.
const widePages = async (page, paths) => {
  const bad = [];
  for (const width of [320, 390, 820, 1024, 1280]) {
    await page.setViewport({ width, height: 900 });
    for (const p of paths) {
      await go(page, p);
      if (await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)) bad.push(`${p}@${width}`);
    }
  }
  await page.setViewport(VIEWPORTS.desktop);
  return bad;
};
// Filter groups open in a small panel on wide screens; open one only if it is closed.
const openGroup = async (page, g) => {
  if (await page.$eval(`[data-testid=fg-${g}]`, (e) => e.getAttribute('aria-expanded') !== 'true')) await tap(page, `[data-testid=fg-${g}]`);
  await page.waitForSelector(`.pop-${g}`); await sleep(80);
};
const next = async (page, id = 'step-next') => { await tap(page, `[data-testid=${id}]`); await sleep(350); };
const stepNo = (page) => page.$eval('[data-testid=stepper]', (e) => Number(e.dataset.step));
const count = (page) => page.$eval('[data-testid=result-count]', (e) => Number(e.dataset.count));

const ROUTES = ['/', '/numbers', '/numbers/pc-001', '/numbers/pc-019', '/wanted', '/wanted/new', '/matching', '/studio', '/list-your-number', '/how-it-works', '/about', '/contact', '/legal', '/privacy', '/terms',
  // v1.0 marketplace pages
  '/find-my-number', '/valuation', '/compare', '/sold', '/insights', '/insights/reading-number-patterns', '/faq', '/seller-guidelines', '/login', '/register',
  '/enquiries', '/demo/submissions',
  '/auctions', '/auctions/au-001', '/auctions/au-003', '/auctions/au-004', '/auctions/au-007'];

// Independent parts run side by side; a crash in one is reported and does not hide the others.
// E2E_ONLY=3,16 runs just those parts; E2E_JOBS sets how many run at once.
const sections = [];
const section = (id, run) => sections.push({ id, run });
const only = (process.env.E2E_ONLY || '').split(',').filter(Boolean);

// 1. Every page × language × viewport: renders, correct dir/lang, no errors, no horizontal overflow
section('1', async () => {
await Promise.all(Object.keys(VIEWPORTS).flatMap((vp) => ['ar', 'en'].map(async (lang) => {
    const page = await newPage(vp);
    for (const r of ROUTES) {
      await go(page, `${r}?lang=${lang}`);
      const info = await page.evaluate(() => ({
        dir: document.documentElement.dir, lang: document.documentElement.lang,
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        h1: document.querySelector('h1')?.textContent?.trim() || '', title: document.title,
      }));
      const ok = info.dir === (lang === 'ar' ? 'rtl' : 'ltr') && info.lang === lang && info.overflow <= 0 && info.h1 && page.errors.length === 0;
      check(`render ${vp} ${lang} ${r}`, ok, ok ? info.title : JSON.stringify({ ...info, errors: page.errors }));
      page.errors.length = 0;
      if (['/', '/numbers', '/numbers/pc-001', '/wanted', '/matching', '/studio'].includes(r)) {
        await page.screenshot({ path: `.e2e/shots/${vp}-${lang}${r.replace(/\//g, '_') || '_home'}.png`, fullPage: true });
      }
    }
    await page.close();
})));
});

// 1b. Laptop and small-phone widths: nothing wider than the screen, sign-up button fully visible
section('1b', async () => {
for (const sizes of [[[1241, 800], [1280, 800], [1366, 768], [1440, 900]], [[1024, 768], [390, 844], [360, 800], [320, 640]]]) {
  await Promise.all(sizes.flatMap(([w, h]) => ['ar', 'en'].map(async (lang) => {
    const page = await newPage('desktop');
    await page.setViewport({ width: w, height: h });
    const bad = [];
    for (const r of ['/', '/numbers', '/numbers/pc-001', '/list-your-number', '/studio']) {
      await go(page, `${r}?lang=${lang}`);
      const wide = await page.evaluate(() => {
        const W = document.documentElement.clientWidth;
        const cta = document.querySelector('[data-testid=register-link]')?.getBoundingClientRect();
        return document.documentElement.scrollWidth > W || (cta?.width > 0 && (cta.left < 0 || cta.right > W));
      });
      if (wide) bad.push(r);
    }
    check(`fits ${w}px ${lang}`, bad.length === 0, bad.join());
    await page.close();
  })));
}
});

// 2. Default language is Arabic; choice persists across navigation and reloads
section('2', async () => {
{
  const page = await newPage('desktop');
  await go(page, '/');
  check('default language is Arabic (RTL)', await page.evaluate(() => document.documentElement.dir === 'rtl' && document.documentElement.lang === 'ar'));
  await page.click('[data-testid=lang-toggle]');
  await sleep(100);
  check('toggle switches to English (LTR)', await page.evaluate(() => document.documentElement.dir === 'ltr'));
  await page.click(`a[href="${P}/numbers"]`);
  await page.waitForSelector('[data-testid=result-count]');
  check('English kept after in-app navigation', await page.evaluate(() => document.documentElement.lang === 'en' && /numbers found/.test(document.body.innerText)));
  await go(page, '/about');
  check('English kept after full reload', await page.evaluate(() => document.documentElement.lang === 'en'));
  await page.click('[data-testid=lang-toggle]');
  await sleep(100);
  check('toggle back to Arabic', await page.evaluate(() => document.documentElement.dir === 'rtl' && document.title.includes('من نحن')));
  await page.close();
}
});

// 3. Catalogue: search, filters, sort, URL state, empty state
section('3', async () => {
{
  const page = await newPage('desktop');
  await go(page, '/numbers?lang=en');
  check('catalogue lists 29 public numbers (pending-review hidden)', (await count(page)) === 29);
  await page.type('[data-testid=search-input]', '77');
  await page.waitForFunction(() => document.querySelector('[data-testid=result-count]').dataset.count === '3', { timeout: 3000 }).catch(() => {});
  check('partial search "77" → 3 results', (await count(page)) === 3, await count(page));
  check('search is reflected in URL', page.url().includes('q=77'));
  await page.click('.cat-search .clear-q');
  await sleep(300);
  await page.click('[data-filter=emirate][data-value=dubai]');
  await sleep(150);
  const dubai = await page.$$eval('[data-testid=number-card] .meta span:first-child', (els) => els.map((e) => e.textContent.trim()));
  check('emirate filter Dubai → 12, all Dubai', dubai.length === 12 && dubai.every((t) => t === 'Dubai'), dubai.join(','));
  await openGroup(page, 'category');
  await page.click('[data-filter=category][data-value=repeated]');
  await sleep(150);
  check('Dubai + Repeated → 3', (await count(page)) === 3);
  await page.select('[data-testid=sort]', 'price-asc');
  await sleep(150);
  const ids = await page.$$eval('[data-testid=number-card]', (els) => els.map((e) => e.dataset.id));
  check('sort low→high within filter', ids.join() === 'pc-029,pc-001,pc-016', ids.join());
  await page.select('[data-testid=sort]', 'price-desc');
  await sleep(150);
  check('price on request stays last when sorting high→low', (await page.$$eval('[data-testid=number-card]', (els) => els.map((e) => e.dataset.id))).join() === 'pc-001,pc-029,pc-016');
  const url = page.url();
  await go(page, url.replace(BASE, ''));
  check('filters restored from shared URL', (await count(page)) === 3, url);
  await go(page, '/numbers?lang=en&min=30000&max=60000');
  const prices = await page.$$eval('[data-testid=number-card]', (els) => els.length);
  check('price range 30K–60K → 4', prices === 4, prices);
  await go(page, '/numbers?lang=en&featured=1');
  check('featured only → 8', (await count(page)) === 8);
  await go(page, '/numbers?lang=en&digits=2');
  check('2-digit numbers → 3', (await count(page)) === 3);
  await go(page, '/numbers?lang=en&status=sold');
  check('status Sold → 1 (PC-019)', (await count(page)) === 1);
  await go(page, '/numbers?lang=en&q=00000');
  check('no-match shows empty state', !!(await page.$('[data-testid=empty]')));
  await go(page, '/numbers?q=PC-006');
  check('search by reference PC-006', (await count(page)) === 1);

  // Emirate → code type → code
  await go(page, '/numbers?lang=en');
  await tap(page, '[data-filter=emirate][data-value=abu-dhabi]');
  await openGroup(page, 'code');
  const codes = () => page.$$eval('[data-testid=code-grid] .chip', (e) => e.map((x) => x.dataset.value));
  check('Abu Dhabi offers number codes only', (await codes()).every((c) => /^\d+$/.test(c)) && await page.$eval('[data-filter=ctype][data-value=letter]', (e) => e.disabled));
  await tap(page, '[data-filter=code][data-value="11"]'); await sleep(150);
  check('code count matches the result', (await count(page)) === 1 && page.url().includes('code=11'));
  await tap(page, '[data-filter=emirate][data-value=dubai]'); await sleep(200);
  check('choosing Dubai replaces Abu Dhabi: one emirate at a time', new URL(page.url()).searchParams.get('emirate') === 'dubai' && (await page.$$('.em-opt[aria-pressed=true]')).length === 1);
  check('changing to Dubai clears the Abu Dhabi code and says so', !page.url().includes('code=') && (await count(page)) === 12 && (await text(page, '[data-testid=code-dropped]')).includes('11'));
  check('Dubai offers letter codes', (await codes()).every((c) => /^[A-Z]+$/.test(c)));
  await go(page, '/numbers?lang=en&emirate=sharjah&code=A');
  check('shared link with an impossible code is repaired, not empty', (await count(page)) === 4 && !!(await page.$('[data-testid=code-dropped]')));
  await go(page, '/numbers?lang=en');
  const badCounts = [];
  for (const g of ['category', 'code', 'digits', 'pattern', 'availability', 'seller', 'price']) {
    await openGroup(page, g);
    for (const o of await page.$$eval(`.pop-${g} .chip:not(:disabled)`, (e) => e.map((x) => ({ f: x.dataset.filter, v: x.dataset.value, n: Number(x.querySelector('.count')?.textContent) })))) {
      await tap(page, `[data-filter=${o.f}][data-value="${o.v}"]`); await sleep(60);
      if ((await count(page)) !== o.n) badCounts.push(`${o.f}:${o.v} ${o.n}≠${await count(page)}`);
      await tap(page, `[data-filter=${o.f}][data-value="${o.v}"]`); await sleep(40);
    }
  }
  check('every filter shows the number of results it really gives', badCounts.length === 0, badCounts.join(', '));
  // Motorcycle plates in the seller form: list of codes in Dubai, typed elsewhere
  await go(page, '/list-your-number?lang=en&vehicle=bike');
  await page.select('#emirate', 'dubai'); await sleep(100);
  const bikeCodes = await page.$$eval('#plateCode option', (e) => e.map((x) => x.value).filter(Boolean));
  await page.select('#emirate', 'sharjah'); await sleep(100);
  await page.type('#plateCode', 'a-1');
  check('seller form knows motorcycle codes', bikeCodes.join() === '1,2' && (await page.$eval('#plateCode', (e) => e.tagName + e.value)) === 'INPUTA1' && !!(await page.$('.plate.is-bike')));
  // One choice per filter: the second press replaces the first
  const many = [];
  for (const g of ['category', 'code', 'digits', 'pattern', 'price', 'availability', 'seller']) {
    await go(page, '/numbers?lang=en');
    await openGroup(page, g);
    const opts = await page.$$eval(`.pop-${g} .chip:not(:disabled)`, (e) => e.map((x) => [x.dataset.filter, x.dataset.value]));
    for (const [f, v] of [opts[0], opts[1], opts[opts.length - 1]]) { await tap(page, `.pop-${g} [data-filter=${f}][data-value="${v}"]`); await sleep(60); }
    const on = await page.$$eval(`.pop-${g} .chip[aria-pressed=true]`, (e) => e.length);
    const chips = (await page.$$('[data-testid=active-chips] button:not([data-testid=clear-all])')).length;
    if (on !== 1 || chips !== 1) many.push(`${g}: ${on} on, ${chips} chips`);
  }
  check('every filter holds one choice only', many.length === 0, many.join(', '));
  // Dubai's two-letter codes, and motorcycles
  await go(page, '/numbers?lang=en&emirate=dubai');
  await openGroup(page, 'code');
  const twoLetters = [];
  for (const c of ['AA', 'BB', 'CC']) { await tap(page, `[data-filter=code][data-value=${c}]`); await sleep(80); twoLetters.push(await count(page)); }
  check('Dubai AA, BB and CC each show a plate', twoLetters.every((n) => n >= 1), twoLetters.join());
  await go(page, '/numbers?lang=en');
  await tap(page, '.cat-body > .veh-switch [data-value=bike]'); await sleep(200);
  check('Motorcycles → 4 motorcycle plates', (await count(page)) === 4 && (await page.$$('[data-testid=number-card] .plate.is-bike')).length === 4);
  await openGroup(page, 'code');
  check('motorcycle codes of Dubai are offered', (await codes()).join() === '1,2');
  await go(page, '/numbers?lang=en&pricing=request');
  check('price on request filter → only POA plates', (await count(page)) >= 1 && await page.$$eval('[data-testid=number-card]', (e) => e.every((x) => x.textContent.includes('Price on request'))));
  await page.close();
}
});

// 4. Mobile filter sheet and menu
section('4', async () => {
{
  const page = await newPage('mobile');
  await go(page, '/numbers');
  await page.click('[data-testid=filter-toggle]');
  await sleep(400);
  check('mobile filter sheet opens', await page.$eval('[data-testid=filters]', (e) => e.classList.contains('open') && e.getBoundingClientRect().top < window.innerHeight));
  await tap(page, '[data-testid=filters] [data-filter=emirate][data-value=sharjah]');
  await sleep(150);
  check('mobile: apply button shows the live count', /4/.test(await text(page, '[data-testid=sheet-apply]')));
  await page.click('[data-testid=sheet-apply]');
  await sleep(400);
  check('mobile: Sharjah filter applied → 4', (await count(page)) === 4);
  await sleep(500);
  check('mobile: applying filters brings the results into view', await page.$eval('[data-testid=results]', (e) => e.getBoundingClientRect().top < window.innerHeight * 0.7));
  check('mobile: the chosen emirate is visible in the rail', await page.$eval('.em-opt[aria-pressed=true]', (e) => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= window.innerWidth; }));
  await page.click('[data-testid=clear-all]');
  await sleep(200);
  check('mobile: clear all → 29', (await count(page)) === 29);
  check('mobile tab bar has five links', (await page.$$eval('[data-testid=tabbar] a', (e) => e.filter((x) => x.getBoundingClientRect().height >= 44).length)) === 5);
  await go(page, '/numbers/pc-001');
  check('plate page swaps the tab bar for the enquiry bar', !(await page.$('[data-testid=tabbar]')) && !!(await page.$('[data-testid=bar-enquire]')));
  await tap(page, '[data-testid=g-next]'); await sleep(900);
  check('gallery moves to the plate on the car (RTL)', await page.$eval('[data-testid=g-tab-1]', (e) => e.getAttribute('aria-current') === 'true'));
  await go(page, '/');
  await page.click('[data-testid=menu-btn]');
  await sleep(400);
  check('mobile menu opens', await page.$eval('#mobile-drawer', (e) => e.classList.contains('open')));
  await page.click(`#mobile-drawer a[href="${P}/contact"]`);
  await sleep(400);
  check('mobile menu navigates and closes', page.url().endsWith('/contact') && !(await page.$eval('#mobile-drawer', (e) => e.classList.contains('open'))));
  await page.close();
}
});

// 5. Number detail page
section('5', async () => {
{
  const page = await newPage('desktop');
  await go(page, '/numbers/pc-001?lang=en');
  const body = await page.evaluate(() => document.body.innerText);
  check('detail shows price, emirate, category, ref, status, update date',
    ['AED 48,000', 'Dubai', 'Repeated', 'PC-001', 'Available', '14 December 2026', 'Demo listing'].every((s) => body.includes(s)));
  await page.evaluate(() => { window.open = () => null; document.addEventListener('click', (e) => { if (e.target.closest('a[href^="https://wa.me"]')) e.preventDefault(); }); });
  await page.click('[data-testid=enquire-btn]');
  await page.waitForSelector('[data-testid=enq-send]');
  const waText = () => page.$eval('[data-testid=enq-send]', (a) => new URL(a.href).searchParams.get('text'));
  let msg = await waText();
  const enqRef = (msg.match(/ENQ-[A-Z0-9]{6}/) || [''])[0];
  check('WhatsApp enquiry carries the plate, listing ref and enquiry ref', msg.includes('A 7777') && msg.includes('PC-001') && !!enqRef, msg);
  await page.click('[data-topic=negotiable]');
  await page.type('[data-testid=enq-name]', 'Tester');
  msg = await waText();
  check('enquiry message follows the chosen questions and name', /negotiable/i.test(msg) && msg.includes('Tester'), msg);
  await retype(page, '[data-testid=enq-text]', 'My own words');
  check('an edited message keeps the reference', (await waText()).includes(enqRef) && (await waText()).startsWith('My own words'));
  await page.click('[data-testid=enq-send]');
  await page.waitForSelector('[data-testid=enq-sent]', { timeout: 3000 }).catch(() => {});
  check('enquiry recorded when WhatsApp opens', (await text(page, '[data-testid=enq-ref]')) === enqRef);
  await tap(page, '[data-testid=enq-mine]');
  await page.waitForSelector('[data-testid=enq-item]', { timeout: 3000 }).catch(() => {});
  check('enquiry listed on the follow-up page', (await text(page, '[data-testid=enq-list]')).includes(enqRef));
  await go(page, '/numbers/pc-001?lang=en');
  await page.click('[data-testid=inquiry-btn]');
  await page.waitForSelector('[data-testid=iq-submit]');
  await page.click('[data-testid=iq-submit]');
  await sleep(120);
  check('message form validates each field', (await page.$$('[data-testid=inquiry-form] [aria-invalid=true]')).length === 3);
  await page.type('[data-testid=iq-name]', 'Tester'); await page.type('[data-testid=iq-phone]', '0501234567'); await page.type('[data-testid=iq-msg]', 'Is it available?');
  await page.click('[data-testid=iq-submit]');
  await page.waitForSelector('[data-testid=inquiry-success]', { timeout: 3000 }).catch(() => {});
  check('message saved with a reference', /ENQ-/.test(await text(page, '[data-testid=inquiry-success]').catch(() => '')));
  await page.keyboard.press('Escape');
  await go(page, '/numbers/pc-001?lang=en');
  check('similar numbers shown (4)', (await page.$$('[data-testid=similar] [data-testid=number-card]')).length === 4);
  const ctx = browser.defaultBrowserContext();
  await ctx.overridePermissions(new URL(BASE).origin, ['clipboard-read', 'clipboard-write']).catch(() => {});
  await page.click('.buy-box [data-testid=share-btn]');
  await sleep(200);
  check('share copies link and shows confirmation', !!(await page.$('.toast')));
  await go(page, '/numbers/pc-999?lang=en');
  check('unknown number shows not-found', !!(await page.$('[data-testid=not-found]')));
  await go(page, '/numbers/pc-019?lang=en');
  check('sold number hides WhatsApp enquiry', !(await page.$('[data-testid=enquire-btn]')) && !(await page.$('[data-testid=bar-enquire]')));
  await page.close();
}
});

// 6. Owner listing form
section('6', async () => {
{
  const page = await newPage('mobile');
  await go(page, '/list-your-number?lang=en');
  await page.evaluate(() => localStorage.removeItem('pc.submissions.v1'));
  await next(page);
  const errs = await page.$$eval('[aria-invalid=true]', (els) => els.length);
  check('empty step is held with errors & summary', errs === 3 && (await stepNo(page)) === 1 && !!(await page.$('[data-testid=err-summary]')), `${errs} invalid fields`);
  check('focus moves to the first problem', await page.evaluate(() => document.activeElement?.id === 'emirate'));
  check('code waits for the emirate', await page.$eval('#plateCode', (e) => e.disabled));
  await page.select('#emirate', 'sharjah');
  check('Sharjah offers only its own codes', (await page.$$eval('#plateCode option', (o) => o.map((x) => x.value).filter(Boolean).join())) === '1,2,3,4,5');
  await page.select('#plateCode', '3');
  await page.type('#plateNumber', '12345');
  await page.select('#category', 'pattern');
  await next(page);
  check('valid step continues', (await stepNo(page)) === 2);
  await page.type('#price', '15000');
  await page.click('input[name=negotiable][value=yes]');
  const pic = join(process.cwd(), 'public/og-image.png');
  await (await page.$('[data-testid=photo-input]')).uploadFile(pic, pic, join(process.cwd(), 'package.json'));
  await page.waitForFunction(() => document.querySelectorAll('[data-testid=photo-preview]').length === 2, { timeout: 5000 }).catch(() => {});
  check('photos previewed, wrong file type refused', (await page.$$('[data-testid=photo-preview]')).length === 2 && (await page.$$eval('.photo-field .error', (e) => e.map((x) => x.textContent).join())).includes('package.json'));
  await page.click('[data-testid=photo-preview] .ph-x');
  await sleep(150);
  check('a photo can be removed', (await page.$$('[data-testid=photo-preview]')).length === 1);
  await next(page);
  await page.type('#fullName', 'Demo Tester');
  await page.type('#mobile', '12345');
  await page.click('#fullName'); await sleep(300);
  check('invalid mobile rejected as soon as the field is left', await page.$eval('#mobile', (e) => e.getAttribute('aria-invalid') === 'true'));
  await page.click('input[name=contactMethod][value=email]');
  await retype(page, '#mobile', '+971 50 123 4567');
  await next(page);
  check('email required when preferred contact is email', (await stepNo(page)) === 3 && await page.$eval('#email', (e) => e.getAttribute('aria-invalid') === 'true'));
  await page.type('#email', 'tester@example.com');
  await next(page);
  const rev = await text(page, '[data-testid=review]');
  check('review step shows what will be sent', ['Sharjah', '12345', '15,000', 'Demo Tester', '+971 50 123 4567'].every((x) => rev.includes(x)), rev.slice(0, 200));
  await tap(page, '[data-testid=list-submit]'); await sleep(200);
  check('consents are required', (await page.$$('[aria-invalid=true]')).length === 3);
  await tap(page, '[data-testid=step-back]'); await sleep(350);
  check('going back keeps the answers', (await page.$eval('#fullName', (e) => e.value)) === 'Demo Tester');
  await next(page);
  await tap(page, '#authority'); await tap(page, '#consent'); await tap(page, '#terms');
  await tap(page, '[data-testid=list-submit]');
  await page.waitForSelector('[data-testid=list-success]', { timeout: 3000 }).catch(() => {});
  const success = await page.$('[data-testid=list-success]');
  const successText = success ? await text(page, '[data-testid=list-success]') : '';
  check('valid submission shows success with honest local-only message', !!success && successText.includes('this device only') && successText.includes('pending review'), successText.slice(0, 80));
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('pc.submissions.v1') || '[]'));
  check('submission saved to local storage with all fields', stored.length === 1 && stored[0].data.plateNumber === '12345' && stored[0].data.plateCode === '3' && stored[0].data.whatsapp === '+971 50 123 4567' && stored[0].data.photos === 1 && !JSON.stringify(stored).includes('data:image') && stored[0].delivery === 'local-only', JSON.stringify(stored[0]?.data));
  await go(page, '/demo/submissions?lang=en');
  check('submission retrievable on /demo/submissions', (await page.$$('[data-testid=sub-item]')).length === 1);
  await page.waitForSelector('[data-testid=sub-photos] img', { timeout: 3000 }).catch(() => {});
  check('its photo was kept on the device', (await page.$$('[data-testid=sub-photos] img')).length === 1);
  await go(page, '/enquiries?lang=en');
  check('request appears under My enquiries', (await text(page, '[data-testid=req-list]')).includes('LST-'));
  await page.close();
}
});

// 7. Contact form
section('7', async () => {
{
  const page = await newPage('desktop');
  await go(page, '/contact?lang=ar');
  await page.click('[data-testid=contact-submit]');
  await sleep(150);
  check('contact: empty submit shows Arabic errors', (await page.$$('.error')).length >= 4 && (await page.evaluate(() => document.body.innerText.includes('يُرجى إدخال اسمك'))));
  await page.type('#c-name', 'مختبر'); await page.type('#c-email', 'tester@example.com');
  await page.type('#c-message', 'أرغب بمعرفة المزيد عن الأرقام المتاحة.');
  await page.click('#c-consent');
  await page.click('[data-testid=contact-submit]');
  await sleep(200);
  check('contact: valid submit shows success', !!(await page.$('[data-testid=contact-success]')));
  await page.close();
}
});

// 10. Smart search
section('10', async () => {
{
  const page = await newPage('desktop');
  await go(page, '/numbers?lang=en');
  await page.type('[data-testid=search-input]', '77??');
  await page.waitForFunction(() => document.querySelector('[data-testid=result-count]').dataset.count === '1', { timeout: 3000 }).catch(() => {});
  check('wildcard search 77?? → A 7777 only', (await count(page)) === 1 && (await page.$eval('[data-testid=number-card]', (e) => e.dataset.id)) === 'pc-001');
  await go(page, '/numbers?lang=en');
  await openGroup(page, 'pattern');
  await tap(page, '[data-filter=pattern][data-value=ABAB]');
  await sleep(150);
  check('shape chip ABAB → 3 (2020, 5050, 8080)', (await count(page)) === 3);
  await tap(page, '[data-filter=pattern][data-value=ABAB]');
  await tap(page, '[data-filter=trait][data-value=palindrome]');
  await sleep(150);
  check('trait Palindrome → 7', (await count(page)) === 7);
  await tap(page, '[data-filter=trait][data-value=palindrome]');
  await tap(page, '[data-filter=trait][data-value=sequential]');
  await sleep(150);
  check('trait Sequential → 1 (1234)', (await count(page)) === 1);
  await go(page, '/numbers?lang=en');
  await openGroup(page, 'code');
  await tap(page, '[data-filter=code][data-value=A]');
  await sleep(200);
  check('plate code filter A → 2', (await count(page)) === 2);
  await openGroup(page, 'pattern');
  await page.type('[data-testid=pattern-input]', '7#');
  await sleep(150);
  check('invalid pattern shows an error', await page.$eval('[data-testid=pattern-input]', (e) => e.getAttribute('aria-invalid') === 'true'));
  await go(page, '/numbers?lang=en&pattern=AAAA&emirate=dubai');
  check('pattern + emirate from URL → 2', (await count(page)) === 2);
  await page.click('[data-testid=clear-all]');
  await sleep(150);
  check('clear all resets to 29', (await count(page)) === 29);
  await page.close();
}
});

// 11. Wanted board + offer dialog
section('11', async () => {
{
  const page = await newPage('desktop');
  await go(page, '/wanted?lang=en');
  await page.evaluate(() => { localStorage.removeItem('pc.submissions.v1'); localStorage.removeItem('pc.wanted.v1'); });
  await go(page, '/wanted?lang=en');
  const wc = () => page.$eval('[data-testid=wanted-count]', (e) => Number(e.dataset.count));
  check('wanted board shows 8 sample requests + sample notice', (await wc()) === 8 && !!(await page.$('[data-testid=sample-notice]')));
  await page.click('[data-filter=w-emirate][data-value=dubai]');
  await sleep(150);
  check('wanted filter Dubai (incl. "any emirate") → 5', (await wc()) === 5, await wc());
  await page.click('[data-filter=w-budget][data-value="25000"]');
  await sleep(150);
  check('wanted filter budget ≤25K within Dubai → 2', (await wc()) === 2, await wc());
  await go(page, '/wanted?lang=en');
  const contact = await page.$eval('[data-testid=wanted-contact]', (a) => decodeURIComponent(a.href));
  check('contact goes via PLATE CULTURE with request ref (no requester contact)', contact.includes('WR-001') && contact.startsWith('https://wa.me/'));
  await page.click('[data-testid=wanted-offer]');
  await sleep(200);
  check('offer dialog opens', await page.$eval('[data-testid=offer-dialog]', (d) => d.open));
  await page.click('[data-testid=offer-submit]');
  await sleep(150);
  check('offer requires consent', (await page.$$('[data-testid=offer-dialog] .error')).length >= 1);
  await page.click('#offer-consent');
  await page.click('[data-testid=offer-submit]');
  await page.waitForSelector('[data-testid=offer-success]', { timeout: 2000 }).catch(() => {});
  const offerTxt = (await page.$('[data-testid=offer-success]')) ? await text(page, '[data-testid=offer-success]') : '';
  check('offer saved locally with honest message', offerTxt.includes('this device only'), offerTxt.slice(0, 60));
  const st = await page.evaluate(() => JSON.parse(localStorage.getItem('pc.submissions.v1') || '[]'));
  check('offer stored (kind offer, listing PC-001 for WR-001)', st[0]?.kind === 'offer' && st[0].data.requestRef === 'WR-001' && st[0].data.listingRef === 'PC-001', JSON.stringify(st[0]?.data));
  await page.keyboard.press('Escape');
  await page.close();
}
});

// 12. Submit a request
section('12', async () => {
{
  const page = await newPage('mobile');
  await go(page, '/wanted/new?lang=en');
  // A button at the bottom edge, pressed while a field has focus: the returning tab bar must not swallow the tap
  await page.type('#w-pattern', '77');
  await page.$eval('[data-testid=step-next]', (e) => e.scrollIntoView({ block: 'end', behavior: 'instant' }));
  const bb = await page.$eval('[data-testid=step-next]', (e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  await page.mouse.move(...bb); await page.mouse.down(); await sleep(90); await page.mouse.up(); await sleep(400);
  check('bottom button works on the first press while typing', (await stepNo(page)) === 2);
  await go(page, '/wanted/new?lang=en');
  await page.select('#w-emirate', 'dubai');
  await page.type('#w-pattern', 'aaaa');
  await next(page);
  await page.type('#w-max', '60000');
  await page.type('#w-min', '70000');
  await next(page);
  check('request: budget order validated', (await stepNo(page)) === 2 && await page.$eval('#w-max', (e) => e.getAttribute('aria-invalid') === 'true'));
  await retype(page, '#w-min', '30000');
  check('request: live preview counts matches', (await text(page, '[data-testid=preview-matches]')).endsWith('1'));
  await next(page);
  await next(page);
  check('request: empty contact step shows errors', (await page.$$('[aria-invalid=true]')).length === 3 && !!(await page.$('[data-testid=err-summary]')));
  await page.type('#w-name', 'Tester');
  await page.type('#w-mobile', '0501234567');
  await page.click('input[name=w-contactMethod][value=whatsapp]');
  await next(page);
  await tap(page, '#w-consent');
  await tap(page, '[data-testid=wanted-form-submit]');
  await page.waitForSelector('[data-testid=wanted-success]', { timeout: 2000 }).catch(() => {});
  const ok = (await page.$('[data-testid=wanted-success]')) ? await text(page, '[data-testid=wanted-success]') : '';
  check('request saved locally, pending review, not sent', ok.includes('this device only') && ok.includes('Pending review'), ok.slice(0, 80));
  const ref = (await page.$('[data-testid=wanted-ref]')) ? await text(page, '[data-testid=wanted-ref]') : '';
  await go(page, '/wanted?lang=en');
  check('own request appears on this device only, marked pending', !!(await page.$(`[data-testid=wanted-local] [data-id="${ref.toLowerCase()}"]`)), ref);
  await go(page, `/matching?request=${ref.toLowerCase()}&lang=en`);
  check('own request matched to A 7777', (await page.$$eval('[data-testid=match-results] .match-item', (els) => els.map((e) => e.dataset.id))).join() === 'pc-001');
  await page.close();
}
});

// 13. Smart matching
section('13', async () => {
{
  const page = await newPage('desktop');
  await go(page, '/matching?lang=en');
  const reasons = await page.$$eval('[data-testid=match-results] [data-reason]', (els) => els.map((e) => e.dataset.reason));
  check('default request WR-001 → PC-001 with reasons', reasons.join() === 'emirate,pattern,budget', reasons.join());
  check('matching shows demo disclaimer', !!(await page.$('[data-testid=matching-notice]')));
  await page.click('[data-testid=tab-listing]');
  await sleep(200);
  await page.select('[data-testid=pick-listing]', 'pc-014');
  await sleep(200);
  const reqs = await page.$$eval('[data-testid=match-results] .match-item', (els) => els.map((e) => e.dataset.id));
  check('listing M 77 matches wanted requests (wr-004 two digits)', reqs.includes('wr-004'), reqs.join());
  check('listing tab reflected in URL', page.url().includes('listing=pc-014'));
  await page.close();
}
});

// 14. Plate Studio
section('14', async () => {
{
  const page = await newPage('desktop');
  await go(page, '/studio?lang=en');
  await retype(page, '[data-testid=studio-number]', '1234');
  await page.select('[data-testid=studio-emirate]', 'sharjah');
  await sleep(150);
  check('studio clears a code the new emirate does not use', (await page.$eval('[data-testid=studio-code]', (e) => e.value)) === '' && !!(await page.$('[data-testid=code-dropped]')));
  await page.select('[data-testid=studio-emirate]', 'fujairah');
  await page.select('[data-testid=studio-code]', 'K');
  await page.click('[data-testid=studio-style-midnight]');
  await sleep(200);
  const st = await page.evaluate(() => ({ digits: document.querySelector('.studio-plate .digits').textContent, code: document.querySelector('.studio-plate .code').textContent, cls: document.querySelector('.studio-plate').className, trait: [...document.querySelectorAll('[data-trait]')].map((e) => e.dataset.trait).join() }));
  check('studio live preview updates (number, code, style)', st.digits === '1234' && st.code === 'K' && st.cls.includes('pv-midnight'), JSON.stringify(st));
  check('studio identity: sequential', st.trait === 'sequential', st.trait);
  check('studio state in shareable URL', /e=fujairah/.test(page.url()) && /n=1234/.test(page.url()) && /s=midnight/.test(page.url()));
  check('studio shows "not an official plate" disclaimer', (await text(page, '[data-testid=studio-disclaimer]')).includes('not an official plate'));
  const dl = join(process.cwd(), '.e2e/downloads');
  rmSync(dl, { recursive: true, force: true }); mkdirSync(dl, { recursive: true });
  const cdp = await page.createCDPSession();
  await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dl, browserContextId: page.browserContext().id, eventsEnabled: true });
  await page.click('[data-testid=studio-download]');
  await page.waitForFunction(() => document.querySelector('.toast')?.textContent.includes('downloaded'), { timeout: 4000 }).catch(() => {});
  await sleep(800);
  const files = readdirSync(dl).filter((f) => f.endsWith('.png'));
  const size = files[0] ? statSync(join(dl, files[0])).size : 0;
  check('studio PNG download saves a real image file', files.length === 1 && size > 20000, `${files.join()} ${size} bytes`);
  const wa = await page.$eval('[data-testid=studio-wa]', (a) => decodeURIComponent(a.href));
  check('studio WhatsApp share has design link', wa.includes('studio?e=fujairah') && wa.startsWith('https://wa.me/?text='));
  await retype(page, '[data-testid=studio-number]', '12');
  await page.$eval('[data-testid=studio-number]', (e) => { e.focus(); e.select(); });
  await page.keyboard.press('Backspace');
  await sleep(150);
  check('studio: empty number shows error and disables download', await page.$eval('[data-testid=studio-download]', (b) => b.disabled) && !!(await page.$('#st-num-err')));
  await page.close();
}
});

// 15. Listing trust, report, share card
section('15', async () => {
{
  const page = await newPage('desktop');
  await go(page, '/numbers/pc-001?lang=en');
  check('shows Pending verification, never Verified', !!(await page.$('[data-testid=pending-verification]')) && !(await page.$('[data-testid=verified-badge]')));
  await page.click('[data-testid=availability-btn]');
  await page.waitForSelector('[data-testid=enq-text]');
  const av = await page.$eval('[data-testid=enq-text]', (a) => a.value);
  check('ask-availability WhatsApp message includes plate & ref', av.includes('A 7777') && av.includes('PC-001'));
  await page.keyboard.press('Escape'); await sleep(150);
  check('number identity shown', (await page.$$eval('[data-testid=identity] [data-trait]', (e) => e.map((x) => x.dataset.trait))).join() === 'repeated');
  await page.waitForSelector('[data-testid=share-img]', { timeout: 4000 }).catch(() => {});
  check('share card image rendered (1080×1350)', await page.$eval('[data-testid=share-img]', (i) => i.naturalWidth === 1080 && i.naturalHeight === 1350).catch(() => false));
  const sw = await page.$eval('[data-testid=share-wa]', (a) => decodeURIComponent(a.href));
  check('share card WhatsApp text has plate, price & link', sw.includes('A 7777') && sw.includes('AED 48,000') && sw.includes('/numbers/pc-001'));
  await page.click('[data-testid=share-download]');
  await page.waitForFunction(() => document.querySelector('.toast')?.textContent.includes('downloaded'), { timeout: 4000 }).catch(() => {});
  check('share card image download works', !!(await page.$('.toast')));
  await page.click('[data-testid=report-btn]');
  await sleep(200);
  await page.click('[data-testid=report-submit]');
  await sleep(100);
  check('report requires a reason', (await page.$$('[data-testid=report-dialog] .error')).length === 1);
  await page.click('input[name=report-reason][value=price]');
  await page.click('[data-testid=report-submit]');
  await page.waitForSelector('[data-testid=report-success]', { timeout: 2000 }).catch(() => {});
  check('report saved locally with honest message', (await page.$('[data-testid=report-success]')) && (await text(page, '[data-testid=report-success]')).includes('not been sent'));
  await go(page, '/numbers/pc-023?lang=en');
  check('pending-review listing is not reachable', !!(await page.$('[data-testid=not-found]')));
  await page.close();
}
});

// 16. v1.0 marketplace: accounts, roles, listing approval, favourites, compare, offers, concierge, valuation
section('16', async () => {
{
  const page = await newPage('desktop');
  const waitUrl = (re) => page.waitForFunction((r) => new RegExp(r).test(location.pathname + location.search), { timeout: 15000 }, re.source).then(() => true).catch(() => false);
  const fill = async (sel, v) => { await page.waitForSelector(sel); await page.type(sel, v); };

  // Browsing never needs an account; protected pages redirect to login
  await go(page, '/account?lang=en');
  check('account page requires login (redirects)', await waitUrl(/\/login/));
  await go(page, '/admin?lang=en');
  check('admin page requires login (redirects)', await waitUrl(/\/login/));

  // Home: smart search, designer disclaimer, categories
  await go(page, '/?lang=en');
  check('home smart search present', !!(await page.$('[data-testid=smart-search]')));
  check('designer shows licensing disclaimer', (await text(page, '[data-testid=designer-disclaimer]')).includes('licensing authority'));
  await page.select('[data-testid=ss-mode]', 'starts').catch(() => {});
  await page.type('[data-testid=ss-number]', '7');
  await tap(page, '[data-testid=ss-submit]');
  await page.waitForSelector('[data-testid=result-count]');
  check('smart search “starts with 7” filters the catalogue', (await page.evaluate(() => location.search.includes('starts=7'))) && (await count(page)) > 0, await page.evaluate(() => location.search));

  // Catalogue grid/list toggle and load more
  await go(page, '/numbers?lang=en');
  const firstCount = (await page.$$('[data-testid=number-card]')).length;
  check('catalogue shows first page of 12', firstCount === 12, String(firstCount));
  while (await page.$('[data-testid=load-more]')) { await tap(page, '[data-testid=load-more]'); await sleep(300); }
  check('load more reveals the rest', (await page.$$('[data-testid=number-card]')).length === (await count(page)));

  // Favourites + compare as a guest
  const cmp = await page.$$('[data-testid=compare-btn]');
  for (const b of cmp.slice(0, 4)) { await b.evaluate((e) => e.click()); await sleep(120); }
  check('compare bar appears', !!(await page.$('[data-testid=compare-bar]')));
  await go(page, '/compare?lang=en');
  const cols = await page.$$eval('[data-testid=compare-table] thead th', (e) => e.length).catch(() => 0);
  check('compare holds max 3 plates', cols > 0 && cols <= 4, `${cols} header cells`);

  // Price on request
  await go(page, '/numbers/pc-016?lang=en');
  check('detail page shows “Price on request”', (await text(page, '[data-testid=price]')) === 'Price on request');
  await go(page, '/numbers?lang=en&min=1');
  check('a price range leaves out “price on request”', !(await page.$$eval('[data-testid=number-card]', (e) => e.some((x) => x.textContent.includes('11111')))));

  // Valuation (indicative, from comparable asking prices only)
  await go(page, '/valuation?lang=en');
  await page.select('#v-code', 'A');
  await page.type('#v-num', '9999');
  await tap(page, '[data-testid=v-submit]');
  await sleep(400);
  const conf = await page.$eval('[data-testid=v-confidence]', (e) => e.textContent).catch(() => '');
  check('valuation shows a range with a confidence label', !!(await page.$('[data-testid=v-range]')) && /low|medium/i.test(conf), conf);

  // Concierge request
  await go(page, '/find-my-number?lang=en');
  await fill('[data-testid=cg-pattern]', '7777');
  await next(page, 'cg-next'); await next(page, 'cg-next');
  await page.type('[data-testid=cg-name]', 'Concierge Tester');
  await page.type('[data-testid=cg-phone]', '+971 50 123 4567');
  await tap(page, '[data-testid=cg-consent]');
  await tap(page, '[data-testid=cg-submit]');
  await page.waitForSelector('[data-testid=concierge-success]', { timeout: 3000 }).catch(() => {});
  check('concierge request saved', !!(await page.$('[data-testid=concierge-success]')));

  // First-run admin setup (only possible while no admin exists)
  await go(page, '/admin/setup?lang=en');
  await fill('[data-testid=as-name]', 'Site Admin');
  await page.type('[data-testid=as-email]', 'admin@test.example');
  await page.type('[data-testid=as-pw]', 'adminpass123');
  await tap(page, '[data-testid=as-submit]');
  check('admin account created → admin dashboard', await waitUrl(/\/admin$/));
  await page.waitForSelector('[data-testid=admin-kpis]', { timeout: 8000 }).catch(() => {});
  check('admin KPIs shown', !!(await page.$('[data-testid=admin-kpis]')));
  await page.waitForFunction(() => /^\s*1/.test(document.querySelector('[data-testid=kpi-concierge]')?.textContent || ''), { timeout: 4000 }).catch(() => {}); // count-up animation
  const concKpi = await page.$eval('[data-testid=kpi-concierge]', (e) => e.textContent).catch(() => '');
  check('admin KPI counts the real concierge request', /^\s*1\D/.test(concKpi), concKpi);
  await page.screenshot({ path: '.e2e/shots/v1-admin-overview.png', fullPage: true });
  await go(page, '/admin/setup?lang=en');
  check('admin setup closed once an admin exists', !(await page.$('[data-testid=admin-setup-form]')));
  await tap(page, '[data-testid=logout-btn]').catch(async () => { await tap(page, '[data-testid=user-menu]'); await sleep(100); await tap(page, '[data-testid=logout-btn]'); });
  await sleep(300);

  // Buyer cannot sell or administer
  await go(page, '/register?lang=en');
  await tap(page, '[data-testid=role-buyer]');
  await next(page);
  await fill('[data-testid=rg-name]', 'Buyer One');
  await page.type('[data-testid=rg-email]', 'buyer@test.example');
  await page.type('[data-testid=rg-pw]', 'buyerpass123');
  await tap(page, '[data-testid=rg-terms]');
  await tap(page, '[data-testid=rg-submit]');
  check('buyer registered → account', await waitUrl(/\/account/));
  await page.waitForSelector('[data-testid=tab-overview]', { timeout: 8000 }).catch(() => {});
  check('buyer has no seller tabs', !(await page.$('[data-testid=tab-listings]')) && !!(await page.$('[data-testid=tab-wishlist]')));
  await go(page, '/admin?lang=en');
  await sleep(500);
  check('buyer is denied the admin dashboard', !(await page.$('[data-testid=admin-kpis]')));
  await go(page, '/account?tab=add&lang=en');
  check('buyer cannot open “add listing”', !(await page.$('[data-testid=lf-submit]')));
  await go(page, '/account?lang=en');
  await tap(page, '[data-testid=logout-btn]').catch(async () => { await tap(page, '[data-testid=user-menu]'); await sleep(100); await tap(page, '[data-testid=logout-btn]'); });
  await sleep(300);

  // Seller registers and submits a listing → pending review, hidden from public
  await go(page, '/register?lang=en');
  await tap(page, '[data-testid=role-seller]');
  await next(page);
  await fill('[data-testid=rg-name]', 'Seller One');
  await page.type('[data-testid=rg-email]', 'seller@test.example');
  await page.type('[data-testid=rg-pw]', 'weak');
  await tap(page, '[data-testid=rg-terms]');
  await tap(page, '[data-testid=rg-submit]');
  await sleep(300);
  check('weak password rejected', await page.$eval('#rg-pw', (e) => e.getAttribute('aria-invalid') === 'true'));
  await tap(page, '[data-testid=rg-pw-toggle]');
  check('password can be shown', await page.$eval('#rg-pw', (e) => e.type === 'text'));
  await retype(page, '[data-testid=rg-pw]', 'sellerpass123');
  await tap(page, '[data-testid=rg-submit]');
  check('seller registered → account', await waitUrl(/\/account/));
  await go(page, '/account?lang=en');
  await sleep(1500);
  await page.screenshot({ path: '.e2e/shots/v1-seller-dashboard.png', fullPage: true });
  const wideAcc = await widePages(page, ['/account?lang=ar', '/account?tab=add&lang=en']);
  check('account pages fit phone, tablet and desktop', wideAcc.length === 0, wideAcc.join(', '));
  await go(page, '/account?tab=add&lang=en');
  await page.waitForSelector('[data-testid=lf-emirate]', { timeout: 8000 });
  await page.select('[data-testid=lf-emirate]', 'dubai');
  await page.select('[data-testid=lf-code]', 'K');
  await page.type('[data-testid=lf-number]', '4242');
  await page.select('[data-testid=lf-category]', 'pattern').catch(() => {});
  await page.type('[data-testid=lf-price]', '42000');
  await (await page.$('[data-testid=photo-input]')).uploadFile(join(process.cwd(), 'public/og-image.png'));
  await page.waitForSelector('[data-testid=photo-preview]', { timeout: 5000 }).catch(() => {});
  await tap(page, '[data-testid=lf-confirm]');
  await tap(page, '[data-testid=lf-submit]');
  await page.waitForSelector('[data-testid=add-success]', { timeout: 3000 }).catch(() => {});
  check('seller listing submitted for review', !!(await page.$('[data-testid=add-success]')));
  await go(page, '/numbers?q=4242&lang=en');
  check('pending listing hidden from the public catalogue', (await count(page)) === 0);
  await tap(page, '[data-testid=logout-btn]').catch(async () => { await tap(page, '[data-testid=user-menu]'); await sleep(100); await tap(page, '[data-testid=logout-btn]'); });
  await sleep(300);

  // Admin logs in and approves it
  await go(page, '/login?lang=en');
  await fill('[data-testid=li-email]', 'admin@test.example');
  await page.type('[data-testid=li-pw]', 'wrongpass1');
  await tap(page, '[data-testid=li-submit]');
  await page.waitForSelector('[data-testid=auth-error]', { timeout: 8000 }).catch(() => {});
  check('wrong password rejected', !!(await page.$('[data-testid=auth-error]')));
  await retype(page, '[data-testid=li-pw]', 'adminpass123');
  await tap(page, '[data-testid=li-submit]');
  await waitUrl(/^(?!.*\/login)/);
  await go(page, '/admin?tab=listings&lang=en');
  await page.waitForSelector('[data-testid=admin-listings]', { timeout: 8000 }).catch(() => {});
  const approve = await page.$('[data-testid=admin-listings] [data-testid=approve]');
  if (approve) await approve.evaluate((e) => e.click());
  await sleep(300);
  await go(page, '/numbers?q=4242&lang=en');
  check('admin approval publishes the listing', (await count(page)) === 1);
  const wideAdm = await widePages(page, ['/admin?lang=ar', '/admin?tab=listings&lang=en']);
  check('admin pages fit phone, tablet and desktop', wideAdm.length === 0, wideAdm.join(', '));
  await go(page, '/numbers?q=4242&lang=en');
  await page.screenshot({ path: '.e2e/shots/v1-approved.png' });
  await tap(page, '[data-testid=logout-btn]').catch(async () => { await tap(page, '[data-testid=user-menu]'); await sleep(100); await tap(page, '[data-testid=logout-btn]'); });
  await sleep(300);

  // Buyer logs in, favourites the new listing and makes an offer
  await go(page, '/login?lang=en');
  await fill('[data-testid=li-email]', 'buyer@test.example');
  await page.type('[data-testid=li-pw]', 'buyerpass123');
  await tap(page, '[data-testid=li-submit]');
  await waitUrl(/^(?!.*\/login)/);
  await go(page, '/numbers?q=4242&lang=en');
  const href = await page.$eval('[data-testid=number-card] a', (a) => a.getAttribute('href'));
  await go(page, href.slice(P.length) + '?lang=en');
  await page.waitForSelector('.g-photo', { timeout: 3000 }).catch(() => {});
  check('seller photo appears in the gallery', (await page.$$('.g-photo')).length === 1);
  await tap(page, '.buy-box [data-testid=fav-btn]');
  await tap(page, '[data-testid=offer-btn]');
  await page.waitForSelector('[data-testid=offer-amount]');
  await tap(page, '[data-testid=offer-submit]');
  await sleep(100);
  check('offer needs an amount', !!(await page.$('[data-testid=offer-form] .error')));
  await page.type('[data-testid=offer-amount]', '38000');
  await tap(page, '[data-testid=offer-submit]');
  await page.waitForSelector('[data-testid=offer-success]', { timeout: 3000 }).catch(() => {});
  check('offer sent', !!(await page.$('[data-testid=offer-success]')));
  await go(page, '/account?tab=wishlist&lang=en');
  check('favourite appears in the wishlist', (await page.$$('[data-testid=wishlist] [data-testid=number-card]')).length === 1);
  await tap(page, '[data-testid=logout-btn]').catch(async () => { await tap(page, '[data-testid=user-menu]'); await sleep(100); await tap(page, '[data-testid=logout-btn]'); });
  await sleep(300);

  // Seller sees the offer and accepts it
  await go(page, '/login?lang=en');
  await fill('[data-testid=li-email]', 'seller@test.example');
  await page.type('[data-testid=li-pw]', 'sellerpass123');
  await tap(page, '[data-testid=li-submit]');
  await waitUrl(/^(?!.*\/login)/);
  await go(page, '/account?tab=offers&lang=en');
  await page.waitForSelector('[data-testid=offer-accept]', { timeout: 5000 }).catch(() => {});
  const acc = await page.$('[data-testid=offer-accept]');
  if (acc) await acc.evaluate((e) => e.click());
  await sleep(200);
  check('seller accepts the offer', !!acc && !(await page.$('[data-testid=offer-accept]')));
  await go(page, '/account?tab=alerts&lang=en');
  check('seller notified (approval + offer)', (await page.$$('[data-testid=notif-list] li')).length >= 2);
  await page.screenshot({ path: '.e2e/shots/v1-seller-alerts.png' });
  check('no console errors during marketplace flows', page.errors.length === 0, page.errors.join(' | '));
  await page.close();
}
});

// 17. Calm mode and image failure
section('17', async () => {
{
  const page = await newPage('desktop');
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await go(page, '/');
  const moving = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect.getKeyframes().some((k) => ['transform', 'translate', 'scale', 'rotate'].some((p) => p in k && k[p] !== 'none'))).length);
  check('reduced motion: nothing moves (short fades only)', moving === 0, moving);
  const ext = await page.evaluate(() => performance.getEntriesByType('resource').map((r) => r.name).filter((n) => !n.startsWith(location.origin)));
  check('no file is loaded from another site', ext.length === 0, ext.join());
  await page.setRequestInterception(true);
  page.on('request', (q) => (q.url().endsWith('.webp') ? q.abort() : q.continue()));
  await go(page, '/contact?lang=en');
  check('page still works when photos fail', !(await page.$('.ph-media img')) && (await text(page, 'h1')).length > 0);
  await page.close();
}
});

// 18. Layout stability while pages load
section('18', async () => {
{
  const page = await newPage('mobile');
  const bad = [];
  for (const r of ['/', '/numbers', '/numbers/pc-001', '/list-your-number', '/insights']) {
    await page.evaluateOnNewDocument(() => { window.__cls = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); });
    await go(page, r); await sleep(700);
    const v = await page.evaluate(() => window.__cls);
    if (v > 0.1) bad.push(`${r} ${v.toFixed(3)}`);
  }
  check('layout shift stays under 0.1', bad.length === 0, bad.join(', '));
  await page.close();
}
});

// 19. Moving photographs
for (const [id, vp] of [['19', 'desktop'], ['19b', 'mobile']]) {
  section(id, async () => {
    // Test machines have no graphics chip: draw in software here, which the site itself declines.
    const gl = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', ...(process.env.E2E_PROXY ? ['--proxy-server=' + process.env.E2E_PROXY] : [])] });
    const page = await newPage(vp, gl);
    await page.evaluateOnNewDocument(() => { window.__allowSoftwareGL = true; const real = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, o) { return real.call(this, t, o && { ...o, failIfMajorPerformanceCaveat: false }); }; });
    const off = [];
    for (const r of ROUTES) {
      await go(page, r);
      await page.waitForFunction(() => document.querySelector('[data-testid=motion]')?.dataset.state !== 'off', { timeout: 6000 }).catch(() => {});
      if ((await page.$eval('[data-testid=motion]', (e) => e.dataset.state).catch(() => 'missing')) !== 'on') off.push(r);
    }
    check(`moving background runs on every page (${vp})`, off.length === 0, off.join());
    const shot = () => page.screenshot({ encoding: 'base64', clip: { x: 0, y: 160, width: 300, height: 120 } });
    await go(page, '/wanted?lang=en'); await sleep(1500);
    const a = await shot(); await sleep(500);
    check(`the picture really moves (${vp})`, a !== (await shot()));
    await page.click('[data-testid=motion-toggle]'); await sleep(900);
    const b = await shot(); await sleep(500);
    check(`stop button freezes it (${vp})`, b === (await shot()));
    await go(page, '/numbers?lang=en'); await sleep(400);
    check(`the choice is kept on other pages (${vp})`, await page.$eval('[data-testid=motion-toggle]', (e) => /Play/.test(e.getAttribute('aria-label'))) && !!(await page.$('[data-testid=motion][data-paused]')));
    check(`no errors with moving pictures (${vp})`, page.errors.length === 0, page.errors.join(' | '));
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await go(page, '/wanted?lang=en'); await sleep(400);
    check(`reduced motion keeps the still photo (${vp})`, (await page.$eval('[data-testid=motion]', (e) => e.dataset.state)) === 'off');
    await gl.close();
  });
}

// 8. Crawl every internal link from every page
section('8', async () => {
{
  const page = await newPage('desktop');
  const seen = new Set();
  const bad = [];
  for (const r of ROUTES.slice(0, -1)) {
    await go(page, r);
    const links = await page.$$eval(`a[href^="${P}/"]`, (as) => as.map((a) => a.getAttribute('href')));
    links.forEach((l) => seen.add(l.slice(P.length) || '/'));
  }
  for (const l of seen) {
    await go(page, l);
    if (await page.$('[data-testid=not-found]')) bad.push(l);
  }
  check(`all ${seen.size} internal links resolve`, bad.length === 0, bad.join(', '));
  await page.close();
}
});

// 9. Static pre-rendered HTML (SEO)
section('9', async () => {
{
  const html = await (await fetch(BASE + '/numbers/pc-003/')).text();
  check('pre-rendered page has its own title/description/OG', html.includes('<title>3 888 · الشارقة') && html.includes('og:title') && html.includes('rel="canonical"'));
  const poa = await (await fetch(BASE + '/numbers/pc-016/')).text();
  check('price on request is written in words in the page description', poa.includes('السعر المطلوب عند الطلب') && !poa.includes('null'));
  const sm = await (await fetch(BASE + '/sitemap.xml')).text();
  const urls = (sm.match(/<url>/g) || []).length;
  check('sitemap lists 54 URLs (no pending listing, no account/admin pages)', urls === 54 && !sm.includes('/auctions/') && !sm.includes('pc-023') && !sm.includes('/account') && !sm.includes('/admin') && !sm.includes('/login'), `${urls} urls`);
  const acc = await (await fetch(BASE + '/account/')).text();
  check('account page pre-rendered as noindex', acc.includes('noindex'));
  const robots = await (await fetch(BASE + '/robots.txt')).text();
  check('robots.txt references sitemap', robots.includes('Sitemap:'));
}
});

// 19. Auctions: open, sealed and invitation bidding, deposit, management, closing, rewards
section('19', async () => {
  const page = await newPage('desktop');
  page.on('dialog', (x) => x.accept(x.type() === 'prompt' ? 'Test reason' : undefined));
  const fill = async (sel, v) => { await page.waitForSelector(sel); await retype(page, sel, v); };
  const val = (sel) => page.$eval(sel, (e) => Number(e.dataset.value)).catch(() => null);
  const account = async (path, name, mail) => { // registers, or signs in when the account exists
    await go(page, path);
    if (path.startsWith('/admin')) { await fill('[data-testid=as-name]', name); await fill('[data-testid=as-email]', mail); await fill('[data-testid=as-pw]', 'password123'); await tap(page, '[data-testid=as-submit]'); await page.waitForSelector('[data-testid=admin-kpis]'); return; }
    await tap(page, '[data-testid=role-buyer]'); await next(page);
    await fill('[data-testid=rg-name]', name); await fill('[data-testid=rg-email]', mail); await fill('[data-testid=rg-pw]', 'password123');
    await tap(page, '[data-testid=rg-terms]'); await tap(page, '[data-testid=rg-submit]'); await page.waitForFunction(() => /\/account/.test(location.pathname));
  };
  const session = (id) => page.evaluate((who) => { const u = JSON.parse(localStorage['pc.db.v1']).users.find((x) => x.email.startsWith(who)); localStorage['pc.session.v1'] = JSON.stringify({ uid: u.id, exp: Date.now() + 864e5 }); }, id);
  const join = async (limit) => { await fill('[data-testid=join-limit]', String(limit)); await tap(page, '[data-testid=join-terms]'); await tap(page, '[data-testid=join-submit]'); await page.waitForSelector('[data-testid=my-entry]'); };
  const bid = async (n) => { await fill('[data-testid=bid-amount]', String(n)); await tap(page, '[data-testid=bid-review]'); await sleep(150); if (await page.$('[data-testid=bid-yes]')) { await tap(page, '[data-testid=bid-yes]'); await sleep(200); } };

  await go(page, '/auctions?lang=en');
  const n = (sel) => page.$$eval(sel, (e) => e.length);
  check('auction list shows live, upcoming and closed auctions', (await n('[data-phase=live]')) === 5 && (await n('[data-phase=upcoming]')) === 1 && (await n('[data-phase=ended]')) === 1);
  await tap(page, '[data-testid=type-sealed]'); await sleep(100);
  check('auction type filter picks one type', (await n('[data-testid=auction-card]')) === (await n('[data-testid=auction-card][data-type=sealed]')) && (await n('[data-testid=auction-card]')) === 2);
  const left = () => page.$eval('[data-testid=countdown]', (e) => Number(e.dataset.left));
  const l1 = await left(); await sleep(2100);
  check('countdown runs', (await left()) < l1);
  await go(page, '/auctions/au-004');
  check('invitation auction hides its bids from others', !!(await page.$('[data-testid=invite-gate]')) && !(await page.$('[data-testid=bid-log]')) && !(await page.evaluate(() => document.body.innerText.includes('48,000'))));
  await go(page, '/numbers/pc-009');
  check('plate page links to its auction', !!(await page.$('[data-testid=in-auction] a')));

  await account('/register?lang=en', 'Bidder One', 'one@test.example');
  await go(page, '/auctions/au-001');
  await fill('[data-testid=join-limit]', '70000');
  check('deposit is 20% of the limit', (await val('[data-testid=join-deposit]')) === 14000);
  await tap(page, '[data-testid=join-submit]'); await sleep(100);
  check('joining needs the terms', !(await page.$('[data-testid=my-entry]')));
  await join(70000);
  await fill('[data-testid=bid-amount]', '52500'); await tap(page, '[data-testid=bid-review]'); await sleep(150);
  check('a bid below the minimum raise is refused', !(await page.$('[data-testid=bid-yes]')) && !!(await page.$('#bd-err')));
  await page.screenshot({ path: '.e2e/shots/auction-open-bid.png' });
  await bid(61000);
  check('bid accepted and leading', (await val('[data-testid=current-bid]')) === 61000 && !!(await page.$('[data-testid=leading]')));
  await go(page, '/auctions/au-003'); await join(40000); await bid(30000);
  check('sealed offer saved, others stay hidden', (await val('[data-testid=my-offer]')) === 30000 && !(await page.evaluate(() => document.body.innerText.includes('26,500'))) && (await page.$eval('[data-testid=sealed-count]', (e) => e.dataset.count)) === '3');
  await go(page, '/auctions/au-004'); await fill('[data-testid=invite-code]', 'nope'); await tap(page, '[data-testid=invite-submit]'); await sleep(100);
  check('wrong invitation code refused', !!(await page.$('#inv-code-err')));
  await fill('[data-testid=invite-code]', 'pc-demo'); await tap(page, '[data-testid=invite-submit]');
  check('invitation code opens the auction', !!(await page.waitForSelector('[data-testid=join-form]', { timeout: 3000 }).catch(() => null)));
  await go(page, '/account?tab=rewards');
  check('rewards count one entry per auction', (await val('[data-testid=reward-points]')) === 100);
  await go(page, '/account?tab=auctions');
  check('my auctions lists both', (await n('[data-testid=my-auctions] tbody tr')) === 2);
  check('auction pages fit every width (bidder)', (await widePages(page, ['/auctions', '/auctions/au-001', '/account?tab=auctions', '/account?tab=rewards'])).length === 0);

  // Administrator
  await page.evaluate(() => localStorage.removeItem('pc.session.v1'));
  await account('/admin/setup?lang=en', 'Site Admin', 'admin@test.example');
  await go(page, '/auctions/au-001');
  check('administrator cannot bid', !!(await page.$('[data-testid=blocked]')) && !(await page.$('[data-testid=join-form]')));
  await go(page, '/admin?tab=auctions');
  const row = (id, act) => page.evaluate((i, x) => document.querySelector(`tr[data-id="${i}"]`).nextElementSibling.querySelector(`[data-testid=${x}]`).click(), id, act);
  await row('au-003', 'au-bidders'); await sleep(150);
  check('sealed offers are hidden from the administrator', !(await page.$eval('[data-testid=auction-dialog]', (e) => /30,000|26,500/.test(e.innerText))));
  await go(page, '/admin?tab=auctions');
  await tap(page, '[data-testid=new-auction]'); await page.waitForSelector('[data-testid=auction-form]');
  await tap(page, '[data-testid=af-publish]'); await sleep(100);
  check('empty auction form explains what is missing', (await n('[data-testid=auction-form] .error')) === 3);
  await page.select('[data-testid=af-plate]', 'pc-001');
  await tap(page, 'input[name=af-type][value=invite]');
  await fill('[data-testid=af-start]', '30000'); await tap(page, '[data-testid=af-owner]');
  await page.screenshot({ path: '.e2e/shots/auction-admin-form.png' });
  await tap(page, '[data-testid=af-publish]'); await sleep(200);
  const id = await page.evaluate(() => JSON.parse(localStorage['pc.db.v1']).auctions.find((a) => a.plateId === 'pc-001')?.id);
  check('auction created', !!id && !(await page.$('[data-testid=auction-form]')));
  await row(id, 'au-invites'); await page.waitForSelector('[data-testid=invite-who]');
  await fill('[data-testid=invite-who]', 'one@test.example'); await tap(page, '[data-testid=invite-add]'); await sleep(150);
  check('member invited by email', await page.evaluate((i) => { const d = JSON.parse(localStorage['pc.db.v1']); return !!d.auctions.find((a) => a.id === i).invites[0].userId; }, id));
  await go(page, '/admin?tab=auctions');
  await row('au-001', 'au-close'); await sleep(200);
  await row('au-001', 'sale-done'); await sleep(200);
  check('closing and finishing the sale works', (await page.$eval('tr[data-id=au-001] [data-testid=au-status]', (e) => e.textContent)) === 'Sale completed');
  await row('au-002', 'au-cancel'); await sleep(150);
  check('auction cancelled', (await page.$eval('tr[data-id=au-002]', (e) => e.dataset.phase)) === 'cancelled');
  await page.screenshot({ path: '.e2e/shots/auction-admin.png', fullPage: true });
  check('auction admin fits every width', (await widePages(page, ['/admin?tab=auctions'])).length === 0);

  await session('one@');
  await go(page, '/auctions/au-001');
  check('winner sees the result', await page.$eval('[data-testid=auction-result]', (e) => e.classList.contains('won') && e.dataset.outcome === 'completed'));
  await go(page, '/account?tab=rewards');
  check('win adds points and reaches silver', (await val('[data-testid=reward-points]')) === 300 && !!(await page.$('.rw-card.tier-silver')));
  check('no errors during the auction journey', page.errors.length === 0, page.errors.join(' | '));
  await page.close();
});

const queue = sections.filter((x) => !only.length || only.includes(x.id));
await Promise.all(Array.from({ length: Number(process.env.E2E_JOBS) || 4 }, async () => {
  for (let x; (x = queue.shift());) {
    try { await x.run(); } catch (e) { check(`part ${x.id} ran to the end`, false, String(e.stack || e).split('\n').slice(0, 6).join(' ')); }
  }
}));

await browser.close();
const failed = results.filter((r) => !r.ok);
writeFileSync('.e2e/report.json', JSON.stringify({ when: new Date().toISOString(), total: results.length, failed: failed.length, results }, null, 2));
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
