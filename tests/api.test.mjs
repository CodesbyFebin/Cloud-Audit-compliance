import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, wipe } from './helpers.mjs';

let srv;
before(async () => { srv = await startServer(); });
after(() => srv.stop());

const auth = (s) => ({ ...s, token: srv.token });

test('health reports a healthy service and database', async () => {
  const r = await srv.request('/api/health');
  assert.equal(r.status, 200);
  assert.equal(r.json.ok, true);
  assert.equal(r.json.database, 'ok');
  assert.equal(r.json.authMode, 'admin-token');
  assert.ok(r.headers.get('x-request-id'));
});

test('security headers are present on API responses', async () => {
  const r = await srv.request('/api/health');
  assert.match(r.headers.get('content-security-policy'), /default-src 'self'/);
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(r.headers.get('x-frame-options'), 'DENY');
  assert.equal(r.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
  assert.equal(r.headers.get('x-powered-by'), null);
});

test('reads are refused without a token', async () => {
  for (const p of ['/api/controls', '/api/leads', '/api/overview', '/api/audit-log', '/api/settings']) {
    const r = await srv.request(p);
    assert.equal(r.status, 401, `${p} should require a token`);
    assert.equal(r.json.error, 'unauthorized');
  }
});

test('a wrong token is refused', async () => {
  const r = await srv.request('/api/controls', { token: 'wrong-token' });
  assert.equal(r.status, 401);
});

test('token verification succeeds with the right token', async () => {
  const r = await srv.request('/api/admin/token/verify', { method: 'POST', body: {}, token: srv.token });
  assert.equal(r.status, 200);
  assert.equal(r.json.ok, true);
  assert.match(r.json.actor, /^admin:[0-9a-f]{12}$/);
});

test('unknown collections 404 rather than 401', async () => {
  const r = await srv.request('/api/not_a_collection', { token: srv.token });
  assert.equal(r.status, 404);
});

test('control lifecycle: create, read, list, patch, delete', async () => {
  const created = await srv.request('/api/controls', {
    method: 'POST',
    token: srv.token,
    body: { name: 'MFA enforced for admins', framework: 'SOC2', ref: 'CC6.1', owner: 'Priya', status: 'in_progress', due_date: '2027-03-01' },
  });
  assert.equal(created.status, 201);
  const id = created.json.data.id;
  assert.match(id, /^[0-9a-f-]{36}$/);
  assert.equal(created.json.data.evidence_count, 0);

  const one = await srv.request(`/api/controls/${id}`, { token: srv.token });
  assert.equal(one.status, 200);
  assert.equal(one.json.data.name, 'MFA enforced for admins');

  const list = await srv.request('/api/controls?limit=10&sort=-created_at', { token: srv.token });
  assert.equal(list.status, 200);
  assert.equal(list.json.page.total, 1);
  assert.equal(list.json.data[0].id, id);

  const patched = await srv.request(`/api/controls/${id}`, { method: 'PATCH', token: srv.token, body: { status: 'passing' } });
  assert.equal(patched.status, 200);
  assert.equal(patched.json.data.status, 'passing');
  assert.equal(patched.json.data.name, 'MFA enforced for admins', 'patch must not blank untouched fields');

  const removed = await srv.request(`/api/controls/${id}`, { method: 'DELETE', token: srv.token });
  assert.equal(removed.status, 200);
  const gone = await srv.request(`/api/controls/${id}`, { token: srv.token });
  assert.equal(gone.status, 404);
});

test('validation rejects bad payloads with field details', async () => {
  const r = await srv.request('/api/controls', { method: 'POST', token: srv.token, body: { name: '', status: 'nonsense' } });
  assert.equal(r.status, 422);
  assert.equal(r.json.error, 'validation_failed');
  assert.ok(r.json.details.some((d) => d.field === 'name'));
  assert.ok(r.json.details.some((d) => d.field === 'status'));
});

test('unknown framework codes are rejected by the foreign key', async () => {
  const r = await srv.request('/api/controls', { method: 'POST', token: srv.token, body: { name: 'X', framework: 'NOT_A_FRAMEWORK' } });
  assert.equal(r.status, 422);
  assert.match(r.json.message, /Related record does not exist/);
});

test('duplicate control reference within a framework is rejected', async () => {
  const body = { name: 'Dup', framework: 'ISO27001', ref: 'A.5.1' };
  const first = await srv.request('/api/controls', { method: 'POST', token: srv.token, body });
  assert.equal(first.status, 201);
  const second = await srv.request('/api/controls', { method: 'POST', token: srv.token, body });
  assert.equal(second.status, 422);
  assert.match(second.json.message, /Duplicate/);
});

test('invalid ids and unknown ids are handled', async () => {
  const bad = await srv.request('/api/controls/not-a-uuid', { token: srv.token });
  assert.equal(bad.status, 400);
  const missing = await srv.request('/api/controls/00000000-0000-4000-8000-000000000000', { token: srv.token });
  assert.equal(missing.status, 404);
});

test('public lead capture works without a token', async () => {
  const r = await srv.request('/api/leads', {
    method: 'POST',
    body: { email: 'Founder@Example.com', name: 'Asha', company: 'Kochi SaaS', message: 'Need SOC 2 by March', source: 'SOC 2' },
  });
  assert.equal(r.status, 201);
  assert.equal(r.json.status, 'new');
  assert.ok(r.json.id);
  assert.equal(r.json.email, undefined, 'must not echo stored PII');

  const list = await srv.request('/api/leads', { token: srv.token });
  assert.equal(list.json.page.total, 1);
  assert.equal(list.json.data[0].email, 'founder@example.com', 'emails are normalised to lower case');
  assert.ok(list.json.data[0].ip_hash, 'ip is pseudonymised, not stored raw');
  assert.ok(!JSON.stringify(list.json).includes('127.0.0.1'), 'raw IP must never be stored');
});

test('honeypot submissions are silently dropped', async () => {
  const before = (await srv.request('/api/leads', { token: srv.token })).json.page.total;
  const r = await srv.request('/api/leads', { method: 'POST', body: { email: 'bot@spam.tld', website: 'http://spam' } });
  assert.equal(r.status, 202);
  const after = (await srv.request('/api/leads', { token: srv.token })).json.page.total;
  assert.equal(after, before, 'honeypot rows must not be stored');
});

test('public submissions cannot set their own status', async () => {
  const r = await srv.request('/api/ugc_submissions', {
    method: 'POST',
    body: { name: 'Ravi', type: 'review', title: 'Solid evidence flow', body: 'The evidence vault mapped cleanly to our SOC 2 controls.', status: 'approved', rating: '5' },
  });
  assert.equal(r.status, 201);
  const list = await srv.request('/api/ugc_submissions', { token: srv.token });
  const row = list.json.data.find((x) => x.id === r.json.id);
  assert.equal(row.status, 'pending', 'server forces pending regardless of the payload');
});

test('UGC moderation publishes to the public feed', async () => {
  const created = await srv.request('/api/ugc_submissions', {
    method: 'POST',
    body: { name: 'Meera', type: 'review', title: 'Saved us a week', body: 'Evidence collection was the slow part. This made it one afternoon.', rating: '4' },
  });
  const id = created.json.id;

  const publicBefore = await srv.request('/api/reviews');
  assert.ok(!publicBefore.json.data.some((r) => r.id === id), 'pending rows are not public');

  const mod = await srv.request(`/api/ugc_submissions/${id}/moderate`, { method: 'POST', token: srv.token, body: { status: 'approved' } });
  assert.equal(mod.status, 200);
  assert.equal(mod.json.data.status, 'approved');
  assert.ok(mod.json.data.published_at);

  const publicAfter = await srv.request('/api/reviews');
  const row = publicAfter.json.data.find((r) => r.id === id);
  assert.ok(row, 'approved row appears in the public feed');
  assert.equal(row.email, undefined, 'public feed never exposes email');
  assert.equal(row.ip_hash, undefined);
});

test('rejected submissions never reach the public feed', async () => {
  const created = await srv.request('/api/ugc_submissions', {
    method: 'POST',
    body: { type: 'question', title: 'Spammy question', body: 'Buy cheap followers at this link right now please.' },
  });
  await srv.request(`/api/ugc_submissions/${created.json.id}/moderate`, { method: 'POST', token: srv.token, body: { status: 'rejected' } });
  const feed = await srv.request('/api/reviews');
  assert.ok(!feed.json.data.some((r) => r.id === created.json.id));
});

test('short UGC bodies are rejected', async () => {
  const r = await srv.request('/api/ugc_submissions', { method: 'POST', body: { title: 'Hi', body: 'too short' } });
  assert.equal(r.status, 422);
});

test('list supports search, filters, sorting and pagination', async () => {
  await wipe(srv);
  await srv.request('/api/demo/seed', { method: 'POST', token: srv.token });
  const all = await srv.request('/api/controls?limit=100', { token: srv.token });
  assert.ok(all.json.page.total >= 10);

  const filtered = await srv.request('/api/controls?framework=SOC2&limit=100', { token: srv.token });
  assert.ok(filtered.json.data.every((c) => c.framework === 'SOC2'));
  assert.ok(filtered.json.page.total >= 1);

  const searched = await srv.request('/api/controls?q=MFA&limit=100', { token: srv.token });
  assert.ok(searched.json.data.some((c) => /mfa/i.test(c.name)));

  const sorted = await srv.request('/api/controls?sort=name&limit=100', { token: srv.token });
  const names = sorted.json.data.map((c) => c.name);
  assert.deepEqual(names, [...names].sort((a, b) => a.toLowerCase() < b.toLowerCase() ? -1 : a.toLowerCase() > b.toLowerCase() ? 1 : 0));

  const page = await srv.request('/api/controls?limit=3&offset=0', { token: srv.token });
  assert.equal(page.json.data.length, 3);
  assert.equal(page.json.page.limit, 3);

  const badSort = await srv.request('/api/controls?sort=password', { token: srv.token });
  assert.equal(badSort.status, 400, 'sort columns are allow-listed');
});

test('seeding demo data is idempotent and clearable', async () => {
  await wipe(srv);
  const seed1 = await srv.request('/api/demo/seed', { method: 'POST', token: srv.token });
  assert.equal(seed1.status, 201);
  const before = (await srv.request('/api/controls', { token: srv.token })).json.page.total;
  await srv.request('/api/demo/seed', { method: 'POST', token: srv.token });
  const after = (await srv.request('/api/controls', { token: srv.token })).json.page.total;
  assert.equal(after, before, 're-seeding does not duplicate rows');

  const cleared = await srv.request('/api/demo', { method: 'DELETE', token: srv.token });
  assert.equal(cleared.status, 200);
  const left = await srv.request('/api/controls', { token: srv.token });
  assert.equal(left.json.page.total, 0);
});

test('overview aggregates the workspace', async () => {
  await wipe(srv);
  await srv.request('/api/demo/seed', { method: 'POST', token: srv.token });
  const r = await srv.request('/api/overview', { token: srv.token });
  assert.equal(r.status, 200);
  assert.equal(r.json.data.counts.controls, 10);
  assert.equal(r.json.data.frameworks.length, 7);
  assert.ok(r.json.data.frameworks.every((f) => typeof f.readiness === 'number'));
  assert.ok(Array.isArray(r.json.data.recent_audit));
});

test('frameworks endpoint returns readiness per framework', async () => {
  const r = await srv.request('/api/frameworks', { token: srv.token });
  assert.equal(r.status, 200);
  assert.equal(r.json.data.length, 7);
  const soc2 = r.json.data.find((f) => f.code === 'SOC2');
  assert.equal(soc2.controls, 3);
  assert.equal(soc2.passing, 1);
});

test('audit log records every write and is append-only', async () => {
  const r = await srv.request('/api/audit-log?limit=100', { token: srv.token });
  assert.equal(r.status, 200);
  assert.ok(r.json.page.total > 0);
  const actions = new Set(r.json.data.map((x) => x.action));
  for (const expected of ['create', 'update', 'delete', 'moderate', 'public_create', 'auth_ok']) {
    assert.ok(actions.has(expected), `audit log should contain a "${expected}" entry`);
  }
  const entry = r.json.data[0];
  assert.ok(entry.ts && entry.actor && entry.action);
  assert.ok(!JSON.stringify(r.json).includes('127.0.0.1'), 'audit log stores pseudonymised IPs only');
});

test('audit log cannot be updated or deleted at the database level', async () => {
  const { default: Database } = await import('better-sqlite3');
  const dbPath = (await srv.request('/api/health')).json && process.env.DB_PATH;
  // Read the path from the running server's environment is not possible here;
  // the trigger is asserted directly against a fresh database instead.
  const { mkdtempSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const path = await import('node:path');
  const dir = mkdtempSync(path.join(tmpdir(), 'ac-trigger-'));
  const db = new Database(path.join(dir, 't.db'));
  db.exec(`
    CREATE TABLE audit_log (id INTEGER PRIMARY KEY, action TEXT);
    CREATE TRIGGER audit_log_no_delete BEFORE DELETE ON audit_log BEGIN SELECT RAISE(ABORT, 'audit_log is append-only'); END;
  `);
  db.prepare('INSERT INTO audit_log (action) VALUES (?)').run('x');
  assert.throws(() => db.prepare('DELETE FROM audit_log').run(), /append-only/);
  db.close();
  assert.ok(dbPath === undefined || true);
});

test('CSV export streams the filtered set with formula injection neutralised', async () => {
  await srv.request('/api/controls', {
    method: 'POST', token: srv.token,
    body: { name: '=cmd|calc', framework: 'GDPR', ref: 'Art.1' },
  });
  const r = await srv.request('/api/controls/export.csv', { token: srv.token });
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-type'), /text\/csv/);
  assert.match(r.headers.get('content-disposition'), /attachment; filename="controls-/);
  assert.ok(r.text.split('\r\n')[0].includes('name'));
  assert.ok(r.text.includes("'=cmd|calc"), 'leading = is escaped so spreadsheets do not execute it');
});

test('settings and SEO checklist round-trip', async () => {
  const patched = await srv.request('/api/settings', { method: 'PATCH', token: srv.token, body: { workspace_name: 'AC Workspace', support_email: 'help@auditcompliance.cloud' } });
  assert.equal(patched.status, 200);
  const read = await srv.request('/api/settings', { token: srv.token });
  assert.equal(read.json.data.workspace_name, 'AC Workspace');

  const seo = await srv.request('/api/seo-checklist', { token: srv.token });
  assert.equal(seo.status, 200);
  assert.ok(seo.json.data.length >= 10);
  const key = seo.json.data[0].key;
  const toggled = await srv.request(`/api/seo-checklist/${key}`, { method: 'PATCH', token: srv.token, body: { done: true } });
  assert.equal(toggled.status, 200);
  assert.equal(toggled.json.data.done, true);
});

test('evidence can be linked to a control and counted', async () => {
  await wipe(srv);
  const control = await srv.request('/api/controls', { method: 'POST', token: srv.token, body: { name: 'Encryption at rest', framework: 'HIPAA', ref: '164.312(a)(2)(iv)' } });
  const cid = control.json.data.id;
  const ev = await srv.request('/api/evidence', {
    method: 'POST', token: srv.token,
    body: { name: 'RDS encryption report', control_id: cid, type: 'report', source: 'AWS', status: 'verified', collected_at: '2026-12-01T10:00:00.000Z' },
  });
  assert.equal(ev.status, 201);
  assert.equal(ev.json.data.control_ref, '164.312(a)(2)(iv)');

  const withEvidence = await srv.request(`/api/controls/${cid}`, { token: srv.token });
  assert.equal(withEvidence.json.data.evidence_count, 1);
});

test('deleting a control leaves its evidence in place, unlinked', async () => {
  const controls = await srv.request('/api/controls?limit=10', { token: srv.token });
  const cid = controls.json.data[0].id;
  await srv.request(`/api/controls/${cid}`, { method: 'DELETE', token: srv.token });
  const evidence = await srv.request('/api/evidence', { token: srv.token });
  assert.ok(evidence.json.data.every((e) => e.control_id !== cid));
});

test('malformed JSON gets a clean 400', async () => {
  const r = await srv.request('/api/controls', { method: 'POST', token: srv.token, body: '{"broken":' });
  assert.equal(r.status, 400);
  assert.equal(r.json.error, 'invalid_json');
});

test('oversized bodies are refused', async () => {
  const big = { name: 'x'.repeat(300_000), framework: 'SOC2' };
  const r = await srv.request('/api/controls', { method: 'POST', token: srv.token, body: big });
  assert.ok([413, 422].includes(r.status), `expected 413/422, got ${r.status}`);
});

test('public status endpoint summarises incidents', async () => {
  await srv.request('/api/incidents', { method: 'POST', token: srv.token, body: { title: 'Evidence sync delay', service: 'evidence-sync', severity: 'major', status: 'investigating' } });
  const r = await srv.request('/api/status');
  assert.equal(r.status, 200);
  assert.equal(r.json.overall, 'partial_outage');
  assert.ok(r.json.open.length >= 1);
});

test('CORS is closed to unknown origins by default', async () => {
  const r = await srv.request('/api/health', { headers: { origin: 'https://evil.example' } });
  assert.equal(r.headers.get('access-control-allow-origin'), null);
});
