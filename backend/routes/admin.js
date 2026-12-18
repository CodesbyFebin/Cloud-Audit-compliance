import { Router } from 'express';
import crypto from 'node:crypto';
import { getDb, now, tx } from '../db/index.js';
import { requireAdmin, tokenFromRequest, isValidToken } from '../lib/auth.js';
import { record, listAudit } from '../lib/audit.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { config } from '../config.js';
import { badRequest, notFound, unauthorized } from '../lib/errors.js';
import { settingsPatch, seoPatch, zodDetails } from '../lib/validate.js';

export const adminRouter = Router();

/**
 * POST /api/admin/token/verify - used by the console login screen.
 * Rate limited and deliberately slow to answer on failure.
 */
adminRouter.post('/admin/token/verify', authLimiter, (req, res, next) => {
  const token = tokenFromRequest(req) || (req.body && req.body.token) || '';
  if (!isValidToken(token)) {
    record(req, { action: 'auth_failed', entity: 'admin', status: 401 });
    return next(unauthorized('That admin token was not accepted'));
  }
  req.actor = `admin:${crypto.createHash('sha256').update(token).digest('hex').slice(0, 12)}`;
  record(req, { action: 'auth_ok', entity: 'admin', status: 200 });
  res.json({
    ok: true,
    actor: req.actor,
    expiresHint: 'Token is a static shared secret. Rotate it by changing ADMIN_TOKEN and restarting.',
    demoMode: config.demoMode,
  });
});

/** GET /api/audit-log - append-only trail, newest first. */
adminRouter.get('/audit-log', requireAdmin, (req, res, next) => {
  try {
    const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 50, 1), 200);
    const offset = Math.max(Number.parseInt(req.query.offset, 10) || 0, 0);
    const { rows, total } = listAudit({
      limit,
      offset,
      entity: req.query.entity || undefined,
      action: req.query.action || undefined,
      since: req.query.since || undefined,
    });
    res.json({ data: rows, page: { limit, offset, total } });
  } catch (err) {
    next(err);
  }
});

/** GET /api/settings - non-secret workspace settings only. */
adminRouter.get('/settings', requireAdmin, (req, res) => {
  const rows = getDb().prepare('SELECT key, value, updated_at FROM settings ORDER BY key').all();
  const settings = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  res.json({
    data: settings,
    meta: { updated_at: Object.fromEntries(rows.map((r) => [r.key, r.updated_at])) },
  });
});

/** PATCH /api/settings - upsert key/value pairs. */
adminRouter.patch('/settings', requireAdmin, (req, res, next) => {
  try {
    const parsed = settingsPatch.safeParse(req.body || {});
    if (!parsed.success) throw badRequest('Validation failed');
    const db = getDb();
    const stmt = db.prepare(`
      INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
    `);
    const ts = now();
    const keys = Object.keys(parsed.data);
    if (!keys.length) throw badRequest('No settings supplied');
    tx(() => {
      for (const key of keys) {
        const value = parsed.data[key];
        stmt.run(key, value === null ? '' : String(value), ts);
      }
    });
    record(req, { action: 'settings_update', entity: 'settings', detail: { keys } });
    const rows = db.prepare('SELECT key, value, updated_at FROM settings ORDER BY key').all();
    res.json({ data: Object.fromEntries(rows.map((r) => [r.key, r.value])) });
  } catch (err) {
    next(err);
  }
});

/** GET /api/seo-checklist */
adminRouter.get('/seo-checklist', requireAdmin, (req, res) => {
  const rows = getDb().prepare('SELECT key, label, done, note, updated_at FROM seo_checklist ORDER BY rowid').all()
    .map((r) => ({ ...r, done: Boolean(r.done) }));
  const done = rows.filter((r) => r.done).length;
  res.json({ data: rows, summary: { done, total: rows.length, percent: rows.length ? Math.round((done / rows.length) * 100) : 0 } });
});

/** PATCH /api/seo-checklist/:key */
adminRouter.patch('/seo-checklist/:key', requireAdmin, (req, res, next) => {
  try {
    const parsed = seoPatch.safeParse(req.body || {});
    if (!parsed.success) throw badRequest('Validation failed', zodDetails(parsed.error));
    const db = getDb();
    const existing = db.prepare('SELECT key, done FROM seo_checklist WHERE key = ?').get(req.params.key);
    if (!existing) throw notFound('Checklist item not found');
    const done = parsed.data.done === undefined ? existing.done : parsed.data.done ? 1 : 0;
    db.prepare('UPDATE seo_checklist SET done = ?, note = COALESCE(?, note), updated_at = ? WHERE key = ?')
      .run(done, parsed.data.note ?? null, now(), req.params.key);
    record(req, { action: 'seo_check', entity: 'seo_checklist', entityId: req.params.key, detail: { done } });
    const row = db.prepare('SELECT key, label, done, note, updated_at FROM seo_checklist WHERE key = ?').get(req.params.key);
    res.json({ data: { ...row, done: Boolean(row.done) } });
  } catch (err) {
    next(err);
  }
});

/** POST /api/demo/seed - idempotent demo dataset for the console. */
adminRouter.post('/demo/seed', requireAdmin, (req, res, next) => {
  try {
    if (!config.demoMode) throw badRequest('Demo mode is disabled (DEMO_MODE=0)');
    const seeded = seedDemo();
    record(req, { action: 'demo_seed', entity: 'demo', status: 201, detail: seeded });
    res.status(201).json({ ok: true, seeded });
  } catch (err) {
    next(err);
  }
});

/** DELETE /api/demo - removes every row tagged demo=1. */
adminRouter.delete('/demo', requireAdmin, (req, res, next) => {
  try {
    const db = getDb();
    const removed = {};
    tx(() => {
      for (const table of ['evidence', 'controls', 'agents', 'incidents']) {
        const r = db.prepare(`DELETE FROM ${table} WHERE demo = 1`).run();
        removed[table] = r.changes;
      }
    });
    record(req, { action: 'demo_clear', entity: 'demo', detail: removed });
    res.json({ ok: true, removed });
  } catch (err) {
    next(err);
  }
});

function seedDemo() {
  const db = getDb();
  const ts = now();
  const id = () => crypto.randomUUID();
  const counts = { controls: 0, evidence: 0, agents: 0, incidents: 0 };

  const controls = [
    ['CC6.1', 'Logical access is restricted to authorised users', 'SOC2', 'Priya Nair', 'passing', '2026-11-30'],
    ['CC6.2', 'MFA is enforced for all administrative access', 'SOC2', 'Priya Nair', 'failing', '2027-01-15'],
    ['CC7.2', 'Security events are monitored and alerted', 'SOC2', 'Arun Menon', 'in_progress', '2027-02-01'],
    ['A.5.15', 'Access control policy is defined and reviewed', 'ISO27001', 'Priya Nair', 'passing', '2026-12-31'],
    ['A.8.16', 'Monitoring activities are planned', 'ISO27001', 'Arun Menon', 'not_started', '2027-03-01'],
    ['A.6.2.4', 'AI system verification and validation', 'ISO42001', 'Devika Rao', 'in_progress', '2027-04-01'],
    ['164.312(a)(1)', 'Access control for ePHI systems', 'HIPAA', 'Meera Iyer', 'passing', '2026-12-15'],
    ['Art.32', 'Security of processing', 'GDPR', 'Meera Iyer', 'in_progress', '2027-01-31'],
    ['S.8(5)', 'Reasonable security safeguards', 'DPDP', 'Rahul Verma', 'failing', '2027-02-15'],
    ['Art.15', 'Transparency and provision of information to deployers', 'EUAIA', 'Devika Rao', 'not_started', '2027-05-01'],
  ];

  tx(() => {
    const insControl = db.prepare(`
      INSERT INTO controls (id, ref, name, description, framework, owner, status, due_date, created_at, updated_at, demo)
      VALUES (@id, @ref, @name, @description, @framework, @owner, @status, @due_date, @created_at, @updated_at, 1)
    `);
    const ids = [];
    for (const [ref, name, framework, owner, status, due] of controls) {
      const row = { id: id(), ref, name, description: null, framework, owner, status, due_date: due, created_at: ts, updated_at: ts };
      try {
        insControl.run(row);
        ids.push(row.id);
        counts.controls++;
      } catch {
        /* duplicate ref for that framework - already seeded */
      }
    }
    const insEvidence = db.prepare(`
      INSERT INTO evidence (id, control_id, name, type, source, status, collected_at, expires_at, notes, created_at, updated_at, demo)
      VALUES (@id, @control_id, @name, @type, @source, @status, @collected_at, @expires_at, @notes, @created_at, @updated_at, 1)
    `);
    const ev = [
      [ids[0], 'Okta MFA policy export', 'config', 'Okta', 'verified', '2026-12-01', '2027-06-01'],
      [ids[1], 'AWS IAM credential report', 'report', 'AWS', 'expired', '2026-06-01', '2026-12-01'],
      [ids[2], 'Datadog monitor screenshots', 'screenshot', 'Datadog', 'pending', '2026-12-10', '2027-03-10'],
      [ids[3], 'Access control policy v4', 'document', 'Confluence', 'verified', '2026-11-20', '2027-11-20'],
    ];
    for (const [control_id, name, type, source, status, collected_at, expires_at] of ev) {
      if (!control_id) continue;
      insEvidence.run({ id: id(), control_id, name, type, source, status, collected_at, expires_at, notes: null, created_at: ts, updated_at: ts });
      counts.evidence++;
    }
    const insAgent = db.prepare(`
      INSERT INTO agents (id, name, kind, vendor, owner, risk, status, scopes, last_seen_at, notes, created_at, updated_at, demo)
      VALUES (@id, @name, @kind, @vendor, @owner, @risk, @status, @scopes, @last_seen_at, @notes, @created_at, @updated_at, 1)
    `);
    const agents = [
      ['Support triage agent', 'ai_agent', 'OpenAI', 'Arun Menon', 'high', 'active', 'tickets:read, tickets:write'],
      ['github-mcp', 'mcp_server', 'GitHub', 'Priya Nair', 'critical', 'active', 'repo:read, pr:write'],
      ['Evidence collector', 'ai_agent', 'Internal', 'Devika Rao', 'medium', 'active', 'evidence:write'],
      ['Legacy analytics bot', 'ai_agent', 'Internal', 'Meera Iyer', 'low', 'suspended', 'analytics:read'],
    ];
    for (const [name, kind, vendor, owner, risk, status, scopes] of agents) {
      insAgent.run({ id: id(), name, kind, vendor, owner, risk, status, scopes, last_seen_at: ts, notes: null, created_at: ts, updated_at: ts });
      counts.agents++;
    }
    const insIncident = db.prepare(`
      INSERT INTO incidents (id, title, service, severity, status, summary, started_at, resolved_at, created_at, updated_at, demo)
      VALUES (@id, @title, @service, @severity, @status, @summary, @started_at, @resolved_at, @created_at, @updated_at, 1)
    `);
    const incidents = [
      ['Evidence sync delay for AWS collector', 'evidence-sync', 'minor', 'monitoring', '2026-12-18T04:10:00.000Z', null],
      ['Console login latency', 'console', 'major', 'resolved', '2026-12-12T09:00:00.000Z', '2026-12-12T10:15:00.000Z'],
    ];
    for (const [title, service, severity, status, started_at, resolved_at] of incidents) {
      insIncident.run({ id: id(), title, service, severity, status, summary: null, started_at, resolved_at, created_at: ts, updated_at: ts });
      counts.incidents++;
    }
  });
  return counts;
}
