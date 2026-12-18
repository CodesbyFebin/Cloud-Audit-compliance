/**
 * Capture proof screenshots of the running app.
 *   node scripts/screenshots.mjs [baseUrl] [outDir]
 * Requires puppeteer-core and a local Chromium (dev-only; not a runtime dependency).
 */
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const BASE = (process.argv[2] || 'http://localhost:3000').replace(/\/$/, '');
const OUT = process.argv[3] || '/scratch/work/shots';
const TOKEN = process.env.ADMIN_TOKEN || '';
const CHROME = process.env.CHROME_PATH || '/usr/local/bin/chromium';

fs.mkdirSync(OUT, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--hide-scrollbars'],
  defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 },
});

const page = await browser.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));

async function shot(name, full = false) {
  await new Promise((r) => setTimeout(r, 450));
  const file = path.join(OUT, `${name}.png`);
  await page.screenshot({ path: file, fullPage: full });
  console.log('shot', file);
}

// 1. public homepage with the injected lead/UGC widget
await page.goto(`${BASE}/demo`, { waitUntil: 'networkidle2' });
await shot('01-public-page-with-widget', true);

// 2. console login
await page.goto(`${BASE}/console`, { waitUntil: 'networkidle2' });
await shot('02-console-login');

// 3. unlock and capture the console
await page.type('#token', TOKEN);
await Promise.all([
  page.waitForFunction(() => !document.querySelector('#app-view').hidden, { timeout: 15000 }),
  page.click('#login-form button[type="submit"]'),
]);
await page.waitForFunction(() => document.querySelector('#content .kpi-card'), { timeout: 15000 });
await shot('03-console-overview', true);

for (const [label, name] of [
  ['Controls', '04-console-controls'],
  ['Evidence vault', '05-console-evidence'],
  ['AI agents & MCP', '06-console-agents'],
  ['Leads', '07-console-leads'],
  ['UGC moderation', '08-console-ugc'],
  ['Frameworks', '09-console-frameworks'],
  ['Audit log', '10-console-audit-log'],
]) {
  await page.evaluate((text) => {
    const btn = [...document.querySelectorAll('#nav .navbtn')].find((b) => b.textContent.trim() === text);
    if (btn) btn.click();
  }, label);
  await page.waitForFunction(() => !document.querySelector('#content .empty') || true, { timeout: 5000 }).catch(() => {});
  await shot(name);
}

// 4. create-record dialog
await page.evaluate(() => {
  const btn = [...document.querySelectorAll('#nav .navbtn')].find((b) => b.textContent.trim() === 'Controls');
  if (btn) btn.click();
});
await new Promise((r) => setTimeout(r, 400));
await page.evaluate(() => {
  const btn = [...document.querySelectorAll('#content button')].find((b) => b.textContent.trim() === 'New');
  if (btn) btn.click();
});
await shot('11-console-new-control-dialog');

console.log(errors.length ? `\nconsole errors:\n${errors.join('\n')}` : '\nno console errors');
await browser.close();
