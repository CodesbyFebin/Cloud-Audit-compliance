#!/usr/bin/env node
/**
 * Build step for a project that has nothing to compile.
 *
 * The site is 151 static HTML files and the server is plain ES modules, so there
 * is no bundler to run. What a deploy still needs is a guarantee that the files
 * it is about to ship are present and complete. That is what this does, and it is
 * safe to run on any host, including one that runs it on every deploy.
 *
 *   node scripts/build.mjs            # full check
 *   node scripts/build.mjs --og-only  # only ensure the social image exists
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ogOnly = process.argv.includes('--og-only');

const REQUIRED = [
  'backend/server.js',
  'backend/app.js',
  'backend/db/migrations/001_init.sql',
  'frontend/index.html',
  'frontend/console/index.html',
  'frontend/assets/console.js',
  'frontend/assets/console.css',
  'frontend/llms.txt',
  'frontend/sitemap.xml',
  'frontend/robots.txt',
];

const OG_PATH = path.join(ROOT, 'frontend', 'og.png');
const OG_MIN_BYTES = 5_000;

function fail(message, hint) {
  console.error(`\nbuild failed: ${message}`);
  if (hint) console.error(`hint: ${hint}`);
  process.exit(1);
}

/**
 * og.png is committed, so the normal path is a size check. If it is missing (a
 * fresh clone of a branch that lost it, or a host that excludes binaries), try to
 * regenerate it, and say exactly what to install when that is not possible.
 */
function ensureOgImage() {
  if (fs.existsSync(OG_PATH)) {
    const size = fs.statSync(OG_PATH).size;
    if (size >= OG_MIN_BYTES) {
      console.log(`og.png present (${Math.round(size / 1024)} KB)`);
      return;
    }
    console.warn(`og.png is only ${size} bytes; regenerating`);
  } else {
    console.warn('og.png is missing; regenerating');
  }

  const script = path.join(ROOT, 'scripts', 'build_og.py');
  const attempt = spawnSync('python3', [script], { cwd: ROOT, encoding: 'utf8' });

  if (attempt.status === 0 && fs.existsSync(OG_PATH) && fs.statSync(OG_PATH).size >= OG_MIN_BYTES) {
    console.log('og.png regenerated');
    return;
  }

  fail(
    'frontend/og.png is missing and could not be generated',
    'install Python 3 with Pillow (pip install pillow) and rerun, or commit frontend/og.png. ' +
      '149 pages reference this file.',
  );
}

function checkRequiredFiles() {
  const missing = REQUIRED.filter((rel) => !fs.existsSync(path.join(ROOT, rel)));
  if (missing.length) {
    fail(`missing required files:\n  - ${missing.join('\n  - ')}`, 'the checkout looks incomplete');
  }
  console.log(`required files present (${REQUIRED.length} checked)`);
}

function countPages() {
  const walk = (dir, out = []) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full, out);
      else if (entry.name.endsWith('.html')) out.push(full);
    }
    return out;
  };
  return walk(path.join(ROOT, 'frontend')).length;
}

if (ogOnly) {
  ensureOgImage();
  process.exit(0);
}

console.log('auditcompliance.cloud build');
console.log(`node ${process.version}`);

checkRequiredFiles();
ensureOgImage();

const pages = countPages();
console.log(`${pages} HTML pages`);
if (pages < 151) {
  fail(`expected at least 151 pages, found ${pages}`, 'the frontend checkout is incomplete');
}

console.log('\nno compilation step required: the pages are static and the server runs as-is');
console.log('next: set ADMIN_TOKEN and IP_HASH_SALT, then start with `npm start`');
