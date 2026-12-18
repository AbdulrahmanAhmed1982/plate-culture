// Quick visual check: node scripts/shots.mjs [path ...]
import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE || 'http://localhost:4173';
const paths = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const errors = [];
for (const spec of paths) {
  const [path, lang = 'ar', vw = '1280'] = spec.split('|');
  const page = await browser.newPage();
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${spec}: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`${spec}: ${e.message}`));
  const mobile = Number(vw) < 600;
  await page.setViewport({ width: Number(vw), height: mobile ? 800 : 900, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile });
  await page.goto(`${BASE}${path}${path.includes('?') ? '&' : '?'}lang=${lang}`, { waitUntil: 'networkidle0' });
  await new Promise((r) => setTimeout(r, 400));
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  const name = `${path.replace(/[^a-z0-9]+/gi, '_')}_${lang}_${vw}.png`;
  await page.screenshot({ path: `.e2e/p3/${name}`, fullPage: true });
  console.log(name, 'overflowX=', overflow);
  await page.close();
}
console.log('errors:', errors.length ? errors : 'none');
await browser.close();
