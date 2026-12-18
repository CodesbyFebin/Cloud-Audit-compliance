import { Router } from 'express';
import { getDb } from '../db/index.js';
import { requireAdmin } from '../lib/auth.js';
import { config } from '../config.js';

export const overviewRouter = Router();

/** GET /api/frameworks - reference list with live readiness numbers. */
overviewRouter.get('/frameworks', requireAdmin, (req, res) => {
  const db = getDb();
  const rows = db.prepare(`
    SELECT f.code, f.name, f.region, f.description,
           COUNT(c.id) AS controls,
           COALESCE(SUM(CASE WHEN c.status = 'passing' THEN 1 ELSE 0 END), 0) AS passing,
           COALESCE(SUM(CASE WHEN c.status = 'failing' THEN 1 ELSE 0 END), 0) AS failing,
           COALESCE(SUM(CASE WHEN c.status = 'in_progress' THEN 1 ELSE 0 END), 0) AS in_progress,
           COALESCE(SUM(CASE WHEN c.status = 'not_started' THEN 1 ELSE 0 END), 0) AS not_started
    FROM frameworks f
    LEFT JOIN controls c ON c.framework = f.code
    GROUP BY f.code
    ORDER BY f.sort_order
  `).all();
  const data = rows.map((r) => ({
    ...r,
    readiness: r.controls ? Math.round((r.passing / r.controls) * 100) : 0,
  }));
  res.json({ data });
});

/** GET /api/overview - the console dashboard in one round trip. */
overviewRouter.get('/overview', requireAdmin, (req, res) => {
  const db = getDb();
  const one = (sql, ...p) => db.prepare(sql).get(...p);

  const counts = {
    controls: one('SELECT COUNT(*) AS n FROM controls').n,
    controls_passing: one("SELECT COUNT(*) AS n FROM controls WHERE status = 'passing'").n,
    controls_failing: one("SELECT COUNT(*) AS n FROM controls WHERE status = 'failing'").n,
    evidence: one('SELECT COUNT(*) AS n FROM evidence').n,
    evidence_verified: one("SELECT COUNT(*) AS n FROM evidence WHERE status = 'verified'").n,
    evidence_expired: one("SELECT COUNT(*) AS n FROM evidence WHERE status = 'expired'").n,
    agents: one('SELECT COUNT(*) AS n FROM agents').n,
    agents_high_risk: one("SELECT COUNT(*) AS n FROM agents WHERE risk IN ('high','critical')").n,
    mcp_servers: one("SELECT COUNT(*) AS n FROM agents WHERE kind = 'mcp_server'").n,
    leads: one('SELECT COUNT(*) AS n FROM leads').n,
    leads_new: one("SELECT COUNT(*) AS n FROM leads WHERE status = 'new'").n,
    ugc: one('SELECT COUNT(*) AS n FROM ugc_submissions').n,
    ugc_pending: one("SELECT COUNT(*) AS n FROM ugc_submissions WHERE status = 'pending'").n,
    incidents_open: one("SELECT COUNT(*) AS n FROM incidents WHERE status != 'resolved'").n,
    audit_entries: one('SELECT COUNT(*) AS n FROM audit_log').n,
  };

  const frameworks = db.prepare(`
    SELECT f.code, f.name,
           COUNT(c.id) AS controls,
           COALESCE(SUM(CASE WHEN c.status = 'passing' THEN 1 ELSE 0 END), 0) AS passing
    FROM frameworks f LEFT JOIN controls c ON c.framework = f.code
    GROUP BY f.code ORDER BY f.sort_order
  `).all().map((r) => ({ ...r, readiness: r.controls ? Math.round((r.passing / r.controls) * 100) : 0 }));

  const evidenceExpiring = db.prepare(`
    SELECT id, name, status, expires_at FROM evidence
    WHERE expires_at IS NOT NULL AND expires_at <= date('now', '+30 day')
    ORDER BY expires_at ASC LIMIT 10
  `).all();

  const recentAudit = db.prepare(`
    SELECT id, ts, actor, action, entity, entity_id AS entityId, status
    FROM audit_log ORDER BY id DESC LIMIT 12
  `).all();

  const failingControls = db.prepare(`
    SELECT id, ref, name, framework, owner, due_date FROM controls
    WHERE status = 'failing' ORDER BY due_date IS NULL, due_date ASC LIMIT 10
  `).all();

  res.json({
    data: {
      counts,
      frameworks,
      evidence_expiring: evidenceExpiring,
      failing_controls: failingControls,
      recent_audit: recentAudit,
      environment: {
        env: config.env,
        version: config.version,
        authMode: config.adminToken ? 'admin-token' : 'open (development only)',
        demoMode: config.demoMode,
      },
    },
  });
});

/** GET /api/readiness - control readiness per framework and status, for charts. */
overviewRouter.get('/readiness', requireAdmin, (req, res) => {
  const db = getDb();
  const rows = db.prepare(`
    SELECT framework, status, COUNT(*) AS n FROM controls GROUP BY framework, status
  `).all();
  res.json({ data: rows });
});
