#!/usr/bin/env node
/**
 * Smoke test against a running instance.
 *   node scripts/smoke.mjs [baseUrl]
 * Requires ADMIN_TOKEN to be exported for the authenticated checks.
 */
const BASE = (process.argv[2] || process.env.BASE || 'http://localhost:3000').replace(/\/$/, '');
const TOKEN = process.env.ADMIN_TOKEN || '';

const checks = [
  ['GET', '/api/health', false, 200],
  ['GET', '/', false, 200],
  ['GET', '/console', false, 200],
  ['GET', '/blog', false, 200],
  ['GET', '/llms.txt', false, 200],
  ['GET', '/sitemap.xml', false, 200],
  ['GET', '/og.png', false, 200],
  ['GET', '/robots.txt', false, 200],
  ['GET', '/privacy', false, 301],
  ['GET', '/api/controls', false, 401],
  ['GET', '/api/controls', true, TOKEN ? 200 : 401],
  ['GET', '/api/overview', true, TOKEN ? 200 : 401],
  ['GET', '/api/audit-log', true, TOKEN ? 200 : 401],
  ['GET', '/api/does-not-exist', true, 404],
];

let failures = 0;

for (const [method, pathname, auth, expected] of checks) {
  const headers = {};
  if (auth && TOKEN) headers['x-admin-token'] = TOKEN;
  try {
    const res = await fetch(BASE + pathname, { method, headers, redirect: 'manual' });
    const ok = res.status === expected;
    if (!ok) failures++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${res.status} (expected ${expected}) ${pathname}`);
  } catch (err) {
    failures++;
    console.log(`FAIL ${pathname}: ${err.message}`);
  }
}

if (!TOKEN) console.log('\nADMIN_TOKEN not set: authenticated checks expected 401 and passed on that basis.');

console.log(`\n${failures === 0 ? 'smoke passed' : `${failures} smoke check(s) failed`}`);
process.exitCode = failures ? 1 : 0;
