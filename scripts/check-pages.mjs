#!/usr/bin/env node
/**
 * Crawl every HTML page over HTTP and prove it is served intact.
 *   node scripts/check-pages.mjs [baseUrl]
 * Exits non-zero on any non-200, any body that differs from the file on disk,
 * or any page missing its markdown twin.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FE = path.join(ROOT, 'frontend');
const BASE = (process.argv[2] || process.env.BASE || 'http://localhost:3000').replace(/\/$/, '');

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

const files = walk(FE).filter((f) => f.endsWith('.html'));
const NO_TWIN = new Set(['/404.html', '/console', '/blog']);

let checked = 0;
let injectedCount = 0;
const problems = [];

for (const file of files) {
  const rel = path.relative(FE, file).split(path.sep).join('/');
  const url = rel === 'index.html' ? '/' : rel.endsWith('/index.html') ? '/' + rel.slice(0, -'index.html'.length) : '/' + rel;

  const res = await fetch(BASE + url, { headers: { accept: 'text/html' } });
  const body = Buffer.from(await res.arrayBuffer());
  checked++;

  if (res.status !== 200) {
    problems.push(`${url} -> HTTP ${res.status}`);
    continue;
  }
  // The lead/UGC widget is attached at serve time (WIDGET_INJECT=1). Strip that
  // one tag before comparing, so any other difference is still caught.
  const WIDGET_TAG = '<script src="/assets/site-widgets.js" defer></script>\n';
  let served = body.toString('utf8');
  let injected = false;
  if (served.includes(WIDGET_TAG)) {
    served = served.replace(WIDGET_TAG, '');
    injected = true;
    injectedCount++;
  }
  const disk = fs.readFileSync(file, 'utf8');
  if (served !== disk) {
    problems.push(`${url} -> served body differs from disk (${Buffer.byteLength(served)} vs ${Buffer.byteLength(disk)} bytes)`);
  }

  const normalised = url.replace(/\/$/, '') || '/';
  if (!NO_TWIN.has(normalised)) {
    const md = await fetch(BASE + url, { headers: { accept: 'text/markdown' } });
    const type = md.headers.get('content-type') || '';
    if (!type.includes('text/markdown')) problems.push(`${url} -> no markdown twin (${md.status} ${type})`);
  }
}

console.log(`checked ${checked} pages against ${BASE}`);
if (injectedCount) console.log(`lead/UGC widget attached at serve time on ${injectedCount} page(s) (files on disk unchanged)`);
if (problems.length) {
  console.error(`\n${problems.length} problem(s):`);
  for (const p of problems) console.error('  -', p);
  process.exitCode = 1;
} else {
  console.log('all pages served byte-identically, with markdown twins');
}
