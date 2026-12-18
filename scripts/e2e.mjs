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
const tap = (page, sel) => page.$eval(sel, (e) => e.click());
const count = (page) => page.$eval('[data-testid=result-count]', (e) => Number(e.dataset.count));

const ROUTES = ['/', '/numbers', '/numbers/pc-001', '/numbers/pc-019', '/wanted', '/wanted/new', '/matching', '/studio', '/list-your-number', '/how-it-works', '/about', '/contact', '/legal', '/privacy', '/terms', '/demo/submissions'];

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
      if (['/', '/numbers', '/numbers/pc-001', '/wanted', '/matching', '/studio'].includes(r)) {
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

// 3. Catalogue: search, filters, sort, URL state, empty state
{
  const page = await newPage('desktop');
  await go(page, '/numbers?lang=en');
  check('catalogue lists 22 public numbers (pending-review hidden)', (await count(page)) === 22);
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
  check('mobile: Sharjah filter applied → 4', (await count(page)) === 4);
  await go(page, '/');
  await page.click('[data-testid=menu-btn]');
  await sleep(400);
  check('mobile menu opens', await page.$eval('#mobile-drawer', (e) => e.classList.contains('open')));
  await page.click(`#mobile-drawer a[href="${P}/contact"]`);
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
  await ctx.overridePermissions(new URL(BASE).origin, ['clipboard-read', 'clipboard-write']).catch(() => {});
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
  await page.click('#authority'); await page.click('#consent'); await page.click('#terms');
  await page.click('[data-testid=list-submit]');
  await sleep(200);
  check('invalid mobile rejected', await page.$eval('#mobile', (e) => e.getAttribute('aria-invalid') === 'true'));
  await retype(page, '#mobile', '+971 50 123 4567');
  await page.click('[data-testid=list-submit]');
  await page.waitForSelector('[data-testid=list-success]', { timeout: 3000 }).catch(() => {});
  const success = await page.$('[data-testid=list-success]');
  const successText = success ? await text(page, '[data-testid=list-success]') : '';
  check('valid submission shows success with honest local-only message', !!success && successText.includes('this device only') && successText.includes('pending review'), successText.slice(0, 80));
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

// 10. Smart search
{
  const page = await newPage('desktop');
  await go(page, '/numbers?lang=en');
  await page.type('[data-testid=search-input]', '77??');
  await page.waitForFunction(() => document.querySelector('[data-testid=result-count]').dataset.count === '1', { timeout: 3000 }).catch(() => {});
  check('wildcard search 77?? → A 7777 only', (await count(page)) === 1 && (await page.$eval('[data-testid=number-card]', (e) => e.dataset.id)) === 'pc-001');
  await go(page, '/numbers?lang=en');
  await tap(page, '[data-filter=pattern][data-value=ABAB]');
  await sleep(150);
  check('shape chip ABAB → 2 (2020, 5050)', (await count(page)) === 2);
  await tap(page, '[data-filter=pattern][data-value=ABAB]');
  await tap(page, '[data-filter=trait][data-value=palindrome]');
  await sleep(150);
  check('trait Palindrome → 3', (await count(page)) === 3);
  await tap(page, '[data-filter=trait][data-value=palindrome]');
  await tap(page, '[data-filter=trait][data-value=sequential]');
  await sleep(150);
  check('trait Sequential → 1 (1234)', (await count(page)) === 1);
  await go(page, '/numbers?lang=en');
  await page.type('[data-testid=code-input]', 'a');
  await sleep(200);
  check('plate code filter A → 2', (await count(page)) === 2);
  await page.type('[data-testid=pattern-input]', '7#');
  await sleep(150);
  check('invalid pattern shows an error', await page.$eval('[data-testid=pattern-input]', (e) => e.getAttribute('aria-invalid') === 'true'));
  await go(page, '/numbers?lang=en&pattern=AAAA&emirate=dubai');
  check('pattern + emirate from URL → 1', (await count(page)) === 1);
  await page.click('.active-chips .chip:last-child');
  await sleep(150);
  check('clear all resets to 22', (await count(page)) === 22);
  await page.close();
}

// 11. Wanted board + offer dialog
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

// 12. Submit a request
{
  const page = await newPage('mobile');
  await go(page, '/wanted/new?lang=en');
  await page.click('[data-testid=wanted-form-submit]');
  await sleep(200);
  check('request: empty submit shows errors', (await page.$$('[aria-invalid=true]')).length >= 3 && !!(await page.$('[data-testid=err-summary]')));
  await page.select('#w-emirate', 'dubai');
  await page.type('#w-pattern', 'aaaa');
  await page.type('#w-max', '60000');
  await page.type('#w-min', '70000');
  await page.type('#w-name', 'Tester');
  await page.type('#w-mobile', '0501234567');
  await page.click('input[name=w-contactMethod][value=whatsapp]');
  await page.click('#w-consent');
  await page.click('[data-testid=wanted-form-submit]');
  await sleep(200);
  check('request: budget order validated', await page.$eval('#w-max', (e) => e.getAttribute('aria-invalid') === 'true'));
  await retype(page, '#w-min', '30000');
  check('request: live preview counts matches', (await text(page, '[data-testid=preview-matches]')).endsWith('1'));
  await page.click('[data-testid=wanted-form-submit]');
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

// 13. Smart matching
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

// 14. Plate Studio
{
  const page = await newPage('desktop');
  await go(page, '/studio?lang=en');
  await retype(page, '[data-testid=studio-number]', '1234');
  await retype(page, '[data-testid=studio-code]', 'k');
  await page.select('[data-testid=studio-emirate]', 'fujairah');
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

// 15. Listing trust, report, share card
{
  const page = await newPage('desktop');
  await go(page, '/numbers/pc-001?lang=en');
  check('shows Pending verification, never Verified', !!(await page.$('[data-testid=pending-verification]')) && !(await page.$('[data-testid=verified-badge]')));
  const av = await page.$eval('[data-testid=availability-btn]', (a) => decodeURIComponent(a.href));
  check('ask-availability WhatsApp message includes plate & ref', av.includes('A 7777') && av.includes('PC-001'));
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

// 8. Crawl every internal link from every page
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

// 9. Static pre-rendered HTML (SEO)
{
  const html = await (await fetch(BASE + '/numbers/pc-003/')).text();
  check('pre-rendered page has its own title/description/OG', html.includes('<title>S 888 · الشارقة') && html.includes('og:title') && html.includes('rel="canonical"'));
  const sm = await (await fetch(BASE + '/sitemap.xml')).text();
  check('sitemap lists 35 URLs (no pending listing)', (sm.match(/<url>/g) || []).length === 35 && !sm.includes('pc-023'));
  const robots = await (await fetch(BASE + '/robots.txt')).text();
  check('robots.txt references sitemap', robots.includes('Sitemap:'));
}

await browser.close();
const failed = results.filter((r) => !r.ok);
writeFileSync('.e2e/report.json', JSON.stringify({ when: new Date().toISOString(), total: results.length, failed: failed.length, results }, null, 2));
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
