import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { startServer, ROOT } from './helpers.mjs';

const FE = path.join(ROOT, 'frontend');
let srv;

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

const pages = walk(FE)
  .filter((f) => f.endsWith('.html'))
  .map((f) => '/' + path.relative(FE, f).split(path.sep).join('/'))
  .map((u) => (u.endsWith('/index.html') ? u.slice(0, -'index.html'.length) : u))
  .sort();

before(async () => { srv = await startServer({ WIDGET_INJECT: '0' }); });
after(() => srv.stop());

test('all 151 HTML pages are served with 200 and byte-identical to disk', async () => {
  assert.equal(pages.length, 151, `expected 151 pages, found ${pages.length}`);
  const failures = [];
  for (const url of pages) {
    const res = await fetch(srv.base + url);
    const body = Buffer.from(await res.arrayBuffer());
    const file = url.endsWith('.html')
      ? path.join(FE, url)
      : path.join(FE, url === '/' ? 'index.html' : `${url}index.html`);
    const disk = fs.readFileSync(file);
    if (res.status !== 200) failures.push(`${url} -> ${res.status}`);
    else if (!body.equals(disk)) failures.push(`${url} -> body differs from disk (${body.length} vs ${disk.length} bytes)`);
  }
  assert.deepEqual(failures, [], `pages not served byte-identically:\n${failures.join('\n')}`);
});

test('clean URLs work without a trailing slash or redirect chain', async () => {
  for (const url of ['/about', '/pricing', '/blog', '/blog/what-is-soc-2', '/console']) {
    const res = await fetch(srv.base + url, { redirect: 'manual' });
    assert.equal(res.status, 200, `${url} should serve directly`);
  }
});

// /console is a noindex app shell and /blog is an index of posts; neither has a
// markdown twin in the source repository. Everything else must negotiate to .md.
const NO_TWIN = new Set(['/404.html', '/console', '/blog']);

test('every page has a markdown twin, served on negotiation', async () => {
  const missing = [];
  for (const url of pages) {
    if (NO_TWIN.has(url.replace(/\/$/, '') || '/')) continue;
    const res = await fetch(srv.base + url, { headers: { accept: 'text/markdown' } });
    const type = res.headers.get('content-type') || '';
    if (res.status !== 200 || !type.includes('text/markdown')) missing.push(`${url} (${res.status} ${type})`);
  }
  assert.deepEqual(missing, [], `pages without a markdown twin:\n${missing.join('\n')}`);
});

test('markdown twins are plain text, not HTML', async () => {
  const res = await fetch(srv.base + '/about', { headers: { accept: 'text/markdown' } });
  const text = await res.text();
  assert.ok(!/<html/i.test(text));
  assert.ok(text.length > 100);
  assert.equal(res.headers.get('vary').includes('Accept'), true);
});

test('_redirects rules are honoured', async () => {
  const cases = [
    ['/privacy', '/privacy-policy'],
    ['/terms', '/terms-of-service'],
    ['/agents', '/ai-agents'],
    ['/checklist', '/checklist-soc-2-audit-readiness'],
    ['/en/about', '/about'],
  ];
  for (const [from, to] of cases) {
    const res = await fetch(srv.base + from, { redirect: 'manual' });
    assert.equal(res.status, 301, `${from} should 301`);
    assert.equal(res.headers.get('location'), to, `${from} should redirect to ${to}`);
  }
});

test('unknown paths return the branded 404 page with status 404', async () => {
  const res = await fetch(srv.base + '/this-page-does-not-exist');
  assert.equal(res.status, 404);
  const body = await res.text();
  assert.match(body, /<html/i);
});

test('the OG image referenced by 149 pages actually exists', async () => {
  const res = await fetch(srv.base + '/og.png');
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'image/png');
  assert.ok(Number(res.headers.get('content-length')) > 5000);
});

test('sitemap index and members are valid XML', async () => {
  for (const p of ['/sitemap.xml', '/sitemap-core.xml', '/sitemap-blog.xml']) {
    const res = await fetch(srv.base + p);
    assert.equal(res.status, 200, p);
    const xml = await res.text();
    assert.match(xml, /<urlset|<sitemapindex/);
  }
});

test('robots.txt keeps the API and console out of the index', async () => {
  const res = await fetch(srv.base + '/robots.txt');
  const text = await res.text();
  assert.match(text, /Disallow: \/api\//);
  assert.match(text, /Disallow: \/console\//);
  assert.match(text, /Sitemap: https:\/\/auditcompliance\.cloud\/sitemap\.xml/);
});

test('the console is noindex and loads only self-hosted assets', async () => {
  const res = await fetch(srv.base + '/console');
  const html = await res.text();
  assert.match(html, /noindex/);
  assert.match(html, /\/assets\/console\.js/);
  assert.match(html, /\/assets\/console\.css/);
  assert.ok(!/<script(?![^>]*src=)/.test(html), 'console must not use inline script');
  const csp = res.headers.get('content-security-policy');
  assert.ok(!csp.includes("script-src 'self' 'unsafe-inline'"), 'console CSP should not allow inline script');
});

test('static assets are cacheable', async () => {
  const res = await fetch(srv.base + '/assets/console.css');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('cache-control'), /max-age/);
});

test('path traversal is refused', async () => {
  for (const p of ['/../package.json', '/..%2fpackage.json', '/assets/../../package.json', '/%2e%2e/backend/config.js']) {
    const res = await fetch(srv.base + p, { redirect: 'manual' });
    assert.ok([400, 403, 404].includes(res.status), `${p} returned ${res.status}`);
    const body = await res.text();
    assert.ok(!body.includes('"dependencies"'), `${p} leaked package.json`);
    assert.ok(!body.includes('ADMIN_TOKEN'), `${p} leaked config`);
  }
});

test('the widget is attached at serve time when enabled, without touching the file', async () => {
  const withWidget = await startServer({ WIDGET_INJECT: '1' });
  try {
    const res = await fetch(withWidget.base + '/demo');
    const html = await res.text();
    assert.match(html, /\/assets\/site-widgets\.js/, 'widget script should be injected');
    const onDisk = fs.readFileSync(path.join(FE, 'demo', 'index.html'), 'utf8');
    assert.ok(!onDisk.includes('site-widgets.js'), 'the HTML file on disk must stay untouched');
    assert.ok(html.startsWith(onDisk.slice(0, 200)), 'injected HTML is the original plus one script tag');

    const legal = await fetch(withWidget.base + '/privacy-policy');
    assert.ok(!(await legal.text()).includes('site-widgets.js'), 'legal pages get no lead form');
  } finally {
    withWidget.stop();
  }
});
