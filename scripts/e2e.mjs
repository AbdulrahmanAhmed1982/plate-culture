/**
 * End-to-end browser test (headless Chrome via puppeteer-core).
 * Usage:  npm run build && npx vite preview --port 4173   (in another terminal)
 *         CHROME_PATH=/path/to/chrome npm run e2e
 * Writes a JSON report to .e2e/report.json and screenshots to .e2e/shots/.
 */
import puppeteer from 'puppeteer-core';
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE = process.env.E2E_URL || 'http://localhost:4173';
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';
mkdirSync('.e2e/shots', { recursive: true });

const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok: !!ok, detail: String(detail) }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-gpu'] });
const VIEWPORTS = {
  mobile: { width: 375, height: 812, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  tablet: { width: 820, height: 1180, isMobile: true, hasTouch: true },
  desktop: { width: 1440, height: 900 },
};

async function newPage(vp = 'desktop') {
  const ctx = await browser.createBrowserContext();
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
const count = (page) => page.$eval('[data-testid=result-count]', (e) => Number(e.dataset.count));

const ROUTES = ['/', '/numbers', '/numbers/pc-001', '/numbers/pc-019', '/list-your-number', '/how-it-works', '/about', '/contact', '/legal', '/demo/submissions'];

// 1. Every page × language × viewport: renders, correct dir/lang, no errors, no horizontal overflow
for (const vp of Object.keys(VIEWPORTS)) {
  for (const lang of ['ar', 'en']) {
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
      if (['/', '/numbers', '/numbers/pc-001', '/list-your-number'].includes(r)) {
        await page.screenshot({ path: `.e2e/shots/${vp}-${lang}${r.replace(/\//g, '_') || '_home'}.png`, fullPage: true });
      }
    }
    await page.close();
  }
}

// 2. Default language is Arabic; choice persists across navigation and reloads
{
  const page = await newPage('desktop');
  await go(page, '/');
  check('default language is Arabic (RTL)', await page.evaluate(() => document.documentElement.dir === 'rtl' && document.documentElement.lang === 'ar'));
  await page.click('[data-testid=lang-toggle]');
  await sleep(100);
  check('toggle switches to English (LTR)', await page.evaluate(() => document.documentElement.dir === 'ltr'));
  await page.click('a[href="/numbers"]');
  await page.waitForSelector('[data-testid=result-count]');
  check('English kept after in-app navigation', await page.evaluate(() => document.documentElement.lang === 'en' && /numbers found/.test(document.body.innerText)));
  await go(page, '/about');
  check('English kept after full reload', await page.evaluate(() => document.documentElement.lang === 'en'));
  await page.click('[data-testid=lang-toggle]');
  await sleep(100);
  check('toggle back to Arabic', await page.evaluate(() => document.documentElement.dir === 'rtl' && document.title.includes('من نحن')));
  await page.close();
}

// 3. Catalogue: search, filters, sort, URL state, empty state
{
  const page = await newPage('desktop');
  await go(page, '/numbers?lang=en');
  check('catalogue lists 20 numbers', (await count(page)) === 20);
  await page.type('[data-testid=search-input]', '77');
  await page.waitForFunction(() => document.querySelector('[data-testid=result-count]').dataset.count === '3', { timeout: 3000 }).catch(() => {});
  check('partial search "77" → 3 results', (await count(page)) === 3, await count(page));
  check('search is reflected in URL', page.url().includes('q=77'));
  await page.click('.cat-search .clear-q');
  await sleep(300);
  await page.click('[data-filter=emirate][data-value=dubai]');
  await sleep(150);
  const dubai = await page.$$eval('[data-testid=number-card] .meta span:first-child', (els) => els.map((e) => e.textContent.trim()));
  check('emirate filter Dubai → 5, all Dubai', dubai.length === 5 && dubai.every((t) => t === 'Dubai'), dubai.join(','));
  await page.click('[data-filter=category][data-value=repeated]');
  await sleep(150);
  check('Dubai + Repeated → 2', (await count(page)) === 2);
  await page.select('[data-testid=sort]', 'price-asc');
  await sleep(150);
  const ids = await page.$$eval('[data-testid=number-card]', (els) => els.map((e) => e.dataset.id));
  check('sort low→high within filter', ids.join() === 'pc-001,pc-016', ids.join());
  await page.select('[data-testid=sort]', 'price-desc');
  await sleep(150);
  check('sort high→low', (await page.$$eval('[data-testid=number-card]', (els) => els.map((e) => e.dataset.id))).join() === 'pc-016,pc-001');
  const url = page.url();
  await go(page, url.replace(BASE, ''));
  check('filters restored from shared URL', (await count(page)) === 2, url);
  await go(page, '/numbers?lang=en&min=30000&max=60000');
  const prices = await page.$$eval('[data-testid=number-card]', (els) => els.length);
  check('price range 30K–60K → 3', prices === 3, prices);
  await go(page, '/numbers?lang=en&featured=1');
  check('featured only → 6', (await count(page)) === 6);
  await go(page, '/numbers?lang=en&digits=2');
  check('2-digit numbers → 3', (await count(page)) === 3);
  await go(page, '/numbers?lang=en&status=sold');
  check('status Sold → 1 (PC-019)', (await count(page)) === 1);
  await go(page, '/numbers?lang=en&q=00000');
  check('no-match shows empty state', !!(await page.$('[data-testid=empty]')));
  await go(page, '/numbers?q=PC-006');
  check('search by reference PC-006', (await count(page)) === 1);
  await page.close();
}

// 4. Mobile filter sheet and menu
{
  const page = await newPage('mobile');
  await go(page, '/numbers');
  await page.click('[data-testid=filter-toggle]');
  await sleep(400);
  check('mobile filter sheet opens', await page.$eval('[data-testid=filters]', (e) => e.classList.contains('open') && e.getBoundingClientRect().top < window.innerHeight));
  await page.click('[data-filter=emirate][data-value=sharjah]');
  await sleep(150);
  await page.click('.sheet-foot .btn-dark');
  await sleep(400);
  check('mobile: Sharjah filter applied → 3', (await count(page)) === 3);
  await go(page, '/');
  await page.click('[data-testid=menu-btn]');
  await sleep(400);
  check('mobile menu opens', await page.$eval('#mobile-drawer', (e) => e.classList.contains('open')));
  await page.click('#mobile-drawer a[href="/contact"]');
  await sleep(400);
  check('mobile menu navigates and closes', page.url().endsWith('/contact') && !(await page.$eval('#mobile-drawer', (e) => e.classList.contains('open'))));
  await page.close();
}

// 5. Number detail page
{
  const page = await newPage('desktop');
  await go(page, '/numbers/pc-001?lang=en');
  const body = await page.evaluate(() => document.body.innerText);
  check('detail shows price, emirate, category, ref, status, update date',
    ['AED 48,000', 'Dubai', 'Repeated', 'PC-001', 'Available', '14 December 2026', 'Demo listing'].every((s) => body.includes(s)));
  const wa = await page.$eval('.buy-box [data-testid=wa-btn]', (a) => a.href);
  const msg = decodeURIComponent(new URL(wa).searchParams.get('text'));
  check('WhatsApp enquiry message includes the plate', msg === 'Hello, I am interested in plate number A 7777 listed on Plate Culture. Please share more details about its availability and asking price.', msg);
  check('similar numbers shown (4)', (await page.$$('[data-testid=similar] [data-testid=number-card]')).length === 4);
  const ctx = browser.defaultBrowserContext();
  await ctx.overridePermissions(BASE, ['clipboard-read', 'clipboard-write']).catch(() => {});
  await page.click('.buy-box [data-testid=share-btn]');
  await sleep(200);
  check('share copies link and shows confirmation', !!(await page.$('.toast')));
  await go(page, '/numbers/pc-999?lang=en');
  check('unknown number shows not-found', !!(await page.$('[data-testid=not-found]')));
  await go(page, '/numbers/pc-019?lang=en');
  check('sold number hides WhatsApp enquiry', !(await page.$('.buy-box [data-testid=wa-btn]')));
  await page.close();
}

// 6. Owner listing form
{
  const page = await newPage('mobile');
  await go(page, '/list-your-number?lang=en');
  await page.evaluate(() => localStorage.removeItem('pc.submissions.v1'));
  await page.click('[data-testid=list-submit]');
  await sleep(200);
  const errs = await page.$$eval('[aria-invalid=true]', (els) => els.length);
  check('empty submit shows errors & summary', errs >= 8 && !!(await page.$('[data-testid=err-summary]')), `${errs} invalid fields`);
  await page.type('#fullName', 'Demo Tester');
  await page.type('#mobile', '0501234567');
  await page.type('#plateCode', 'b');
  await page.type('#plateNumber', '12345');
  await page.select('#emirate', 'sharjah');
  await page.select('#category', 'pattern');
  await page.type('#price', '15000');
  await page.click('input[name=negotiable][value=yes]');
  await page.click('input[name=contactMethod][value=email]');
  await page.click('[data-testid=list-submit]');
  await sleep(200);
  check('email required when preferred contact is email', await page.$eval('#email', (e) => e.getAttribute('aria-invalid') === 'true'));
  await page.type('#email', 'tester@example.com');
  await retype(page, '#mobile', '12345');
  await page.click('#authority'); await page.click('#consent');
  await page.click('[data-testid=list-submit]');
  await sleep(200);
  check('invalid mobile rejected', await page.$eval('#mobile', (e) => e.getAttribute('aria-invalid') === 'true'));
  await retype(page, '#mobile', '+971 50 123 4567');
  await page.click('[data-testid=list-submit]');
  await page.waitForSelector('[data-testid=list-success]', { timeout: 3000 }).catch(() => {});
  const success = await page.$('[data-testid=list-success]');
  const successText = success ? await text(page, '[data-testid=list-success]') : '';
  check('valid submission shows success with honest local-only message', !!success && successText.includes('this device only'), successText.slice(0, 80));
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('pc.submissions.v1') || '[]'));
  check('submission saved to local storage with all fields', stored.length === 1 && stored[0].data.plateNumber === '12345' && stored[0].data.plateCode === 'B' && stored[0].data.whatsapp === '+971 50 123 4567' && stored[0].delivery === 'local-only', JSON.stringify(stored[0]?.data));
  await go(page, '/demo/submissions?lang=en');
  check('submission retrievable on /demo/submissions', (await page.$$('[data-testid=sub-item]')).length === 1);
  await page.close();
}

// 7. Contact form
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

// 8. Crawl every internal link from every page
{
  const page = await newPage('desktop');
  const seen = new Set();
  const bad = [];
  for (const r of ROUTES.slice(0, 9)) {
    await go(page, r);
    const links = await page.$$eval('a[href^="/"]', (as) => as.map((a) => a.getAttribute('href')));
    links.forEach((l) => seen.add(l));
  }
  for (const l of seen) {
    await go(page, l);
    if (await page.$('[data-testid=not-found]')) bad.push(l);
  }
  check(`all ${seen.size} internal links resolve`, bad.length === 0, bad.join(', '));
  await page.close();
}

// 9. Static pre-rendered HTML (SEO)
{
  const html = await (await fetch(BASE + '/numbers/pc-003/')).text();
  check('pre-rendered page has its own title/description/OG', html.includes('<title>S 888 · الشارقة') && html.includes('og:title') && html.includes('rel="canonical"'));
  const sm = await (await fetch(BASE + '/sitemap.xml')).text();
  check('sitemap lists 27 URLs', (sm.match(/<url>/g) || []).length === 27);
  const robots = await (await fetch(BASE + '/robots.txt')).text();
  check('robots.txt references sitemap', robots.includes('Sitemap:'));
}

await browser.close();
const failed = results.filter((r) => !r.ok);
writeFileSync('.e2e/report.json', JSON.stringify({ when: new Date().toISOString(), total: results.length, failed: failed.length, results }, null, 2));
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
