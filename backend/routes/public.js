import { Router } from 'express';
import { getDb } from '../db/index.js';
import { badRequest } from '../lib/errors.js';

export const publicRouter = Router();

/**
 * GET /api/reviews - approved community submissions only.
 * Never returns email, ip_hash or moderation metadata.
 */
publicRouter.get('/reviews', (req, res, next) => {
  try {
    const type = req.query.type;
    if (type && !['review', 'question', 'case_study'].includes(type)) throw badRequest('Invalid type');
    const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 20, 1), 50);
    const offset = Math.max(Number.parseInt(req.query.offset, 10) || 0, 0);

    const where = ["status = 'approved'"];
    const params = { limit, offset };
    if (type) {
      where.push('type = @type');
      params.type = type;
    }
    const clause = `WHERE ${where.join(' AND ')}`;
    const db = getDb();
    const total = db.prepare(`SELECT COUNT(*) AS n FROM ugc_submissions ${clause}`).get(params).n;
    const rows = db.prepare(`
      SELECT id, name, type, title, body, rating, published_at
      FROM ugc_submissions ${clause}
      ORDER BY COALESCE(published_at, created_at) DESC
      LIMIT @limit OFFSET @offset
    `).all(params);
    res.json({ data: rows, page: { limit, offset, total } });
  } catch (err) {
    next(err);
  }
});

/** GET /api/status - public service status derived from unresolved incidents. */
publicRouter.get('/status', (req, res, next) => {
  try {
    const db = getDb();
    const open = db.prepare(`
      SELECT id, title, service, severity, status, summary, started_at, resolved_at
      FROM incidents
      WHERE status != 'resolved'
      ORDER BY CASE severity WHEN 'critical' THEN 0 WHEN 'major' THEN 1 WHEN 'minor' THEN 2 ELSE 3 END, started_at DESC
      LIMIT 50
    `).all();
    const recent = db.prepare(`
      SELECT id, title, service, severity, status, started_at, resolved_at
      FROM incidents WHERE status = 'resolved'
      ORDER BY resolved_at DESC LIMIT 10
    `).all();
    const overall = open.some((i) => i.severity === 'critical')
      ? 'major_outage'
      : open.some((i) => i.severity === 'major')
        ? 'partial_outage'
        : open.length
          ? 'degraded'
          : 'operational';
    res.json({ overall, open, recent, checked_at: new Date().toISOString() });
  } catch (err) {
    next(err);
  }
});
