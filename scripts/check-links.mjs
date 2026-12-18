#!/usr/bin/env node
/**
 * Offline link and asset audit for the static site.
 *   node scripts/check-links.mjs
 * Reports broken internal links, missing assets, missing markdown twins,
 * sitemap drift, duplicate titles/descriptions and pages missing OG tags.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FE = path.join(ROOT, 'frontend');

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

const all = walk(FE);
const html = all.filter((f) => f.endsWith('.html'));
const rel = (p) => path.relative(FE, p).split(path.sep).join('/');

function resolves(href) {
  const p = href.split('#')[0].split('?')[0];
  if (!p || p === '/') return fs.existsSync(path.join(FE, 'index.html'));
  const cand = path.join(FE, p);
  return (
    (fs.existsSync(cand) && fs.statSync(cand).isFile()) ||
    (fs.existsSync(cand) && fs.existsSync(path.join(cand, 'index.html'))) ||
    fs.existsSync(`${cand}.html`) ||
    fs.existsSync(`${cand}.md`)
  );
}

const brokenLinks = new Map();
const missingAssets = new Map();
const twinMissing = [];
const twinKnown = [];
const KNOWN_NO_TWIN = new Set(['console/index.html', 'blog/index.html']);
const noOg = [];
const dupTitles = new Map();
const dupDescs = new Map();

for (const file of html) {
  const src = fs.readFileSync(file, 'utf8');
  const r = rel(file);

  for (const m of src.matchAll(/href="([^"#?]+)(?:[?#][^"]*)?"/g)) {
    const href = m[1];
    if (/^(https?:|mailto:|tel:|data:)/.test(href)) continue;
    if (!resolves(href)) {
      if (!brokenLinks.has(href)) brokenLinks.set(href, []);
      brokenLinks.get(href).push(r);
    }
  }

  for (const m of src.matchAll(/(?:src|href)="(\/[^"?#]+\.(?:png|jpg|jpeg|svg|webp|ico|css|js|xml|txt|json))"/g)) {
    if (!fs.existsSync(path.join(FE, m[1]))) {
      missingAssets.set(m[1], (missingAssets.get(m[1]) || 0) + 1);
    }
  }

  // /console is a noindex app shell and /blog is an index of posts; neither has a
  // markdown twin. Both are documented content gaps, so they are reported as
  // warnings rather than failing the build.
  if (!r.endsWith('404.html')) {
    const twin = r === 'index.html' ? 'index.md' : r.replace(/\/index\.html$/, '.md');
    if (!fs.existsSync(path.join(FE, twin))) {
      if (KNOWN_NO_TWIN.has(r)) twinKnown.push(r);
      else twinMissing.push(r);
    }
  }

  if (!/property="og:title"/.test(src)) noOg.push(r);

  const title = (src.match(/<title>([^<]*)<\/title>/) || [])[1] || '';
  const desc = (src.match(/name="description" content="([^"]*)"/) || [])[1] || '';
  dupTitles.set(title, (dupTitles.get(title) || 0) + 1);
  dupDescs.set(desc, (dupDescs.get(desc) || 0) + 1);
}

const sitemapLocs = new Set();
for (const f of ['sitemap-core.xml', 'sitemap-blog.xml']) {
  const p = path.join(FE, f);
  if (!fs.existsSync(p)) continue;
  for (const m of fs.readFileSync(p, 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)) {
    sitemapLocs.add(m[1].replace('https://auditcompliance.cloud', ''));
  }
}
const pages = html
  .map(rel)
  .filter((r) => r.endsWith('index.html'))
  .map((r) => (r === 'index.html' ? '/' : '/' + r.replace(/\/index\.html$/, '')))
  .filter((u) => u !== '/console' && u !== '/404');
const notInSitemap = pages.filter((u) => !sitemapLocs.has(u) && !sitemapLocs.has(`${u}/`));

const report = {
  pages: html.length,
  brokenLinks: [...brokenLinks].map(([href, pagesList]) => ({ href, pages: pagesList.length, sample: pagesList.slice(0, 3) })),
  missingAssets: [...missingAssets].map(([p, n]) => ({ path: p, referencedBy: n })),
  missingMarkdownTwin: twinMissing,
  knownMarkdownTwinGaps: twinKnown,
  pagesMissingOgTitle: noOg.length,
  duplicateTitles: [...dupTitles].filter(([t, n]) => t && n > 1).map(([t, n]) => ({ title: t, count: n })),
  duplicateDescriptions: [...dupDescs].filter(([d, n]) => d && n > 1).length,
  pagesNotInSitemap: notInSitemap,
};

console.log(JSON.stringify(report, null, 2));

const failures =
  report.brokenLinks.length +
  report.missingAssets.length +
  report.missingMarkdownTwin.length +
  report.pagesNotInSitemap.length;

if (report.knownMarkdownTwinGaps.length) {
  console.log(`\nknown gaps (not failures): ${report.knownMarkdownTwinGaps.join(', ')} have no markdown twin`);
}
console.log(failures ? `\n${failures} problem(s) found` : '\nlink audit clean');
process.exitCode = failures ? 1 : 0;
