import { Router } from 'express';
import { entities, entityNames, getEntity } from '../services/entities.js';
import { create, getOne, list, patch, remove, toCsv } from '../services/crud.js';
import { requireAdmin } from '../lib/auth.js';
import { record } from '../lib/audit.js';
import { hashIp } from '../config.js';
import { badRequest, notFound, unprocessable } from '../lib/errors.js';
import { writeLimiter, exportLimiter } from '../middleware/rateLimit.js';
import { getDb, now } from '../db/index.js';

export const collectionsRouter = Router();

/** Reject unknown collections before any auth work happens. */
function resolveEntity(req, res, next) {
  if (!getEntity(req.params.collection)) {
    return next(notFound(`Unknown collection "${req.params.collection}"`));
  }
  return next();
}

/** GET /api/collections - record counts per collection. */
collectionsRouter.get('/collections', requireAdmin, (req, res) => {
  const db = getDb();
  const collections = entityNames.map((name) => {
    const e = entities[name];
    const n = db.prepare(`SELECT COUNT(*) AS n FROM ${e.table}`).get().n;
    return { name, label: e.label, records: n, publicCreate: Boolean(e.publicCreate) };
  });
  res.json({ collections });
});

/**
 * Public write pipeline shared by leads and UGC: honeypot, length floor,
 * forced server-side status, no echoing of stored PII.
 */
function publicCreate(name, req, res, next) {
  const entity = getEntity(name);
  try {
    const body = req.body || {};
    // Honeypot filled: accept quietly, store nothing.
    if (typeof body.website === 'string' && body.website.trim() !== '') {
      record(req, { action: 'honeypot_reject', entity: name, status: 202 });
      return res.status(202).json({ ok: true });
    }
    delete body.website;
    // Reject link spam in the free-text fields of anonymous submissions.
    const text = `${body.message || ''} ${body.body || ''}`;
    const linkCount = (text.match(/https?:\/\//gi) || []).length;
    if (linkCount > 3) throw unprocessable('Please reduce the number of links in your message', [
      { field: 'body', message: 'Too many links' },
    ]);

    const forced = name === 'leads' ? { status: 'new' } : { status: 'pending' };
    const { ip_hash, user_agent, ...rest } = body;
    const row = create(name, { ...rest, ...forced }, { ip_hash, user_agent });
    record(req, { action: 'public_create', entity: name, entityId: row.id, status: 201 });

    const payload = { ok: true, id: row.id, status: row.status };
    if (name === 'leads') payload.message = 'Thanks. We reply within one business day.';
    if (name === 'ugc_submissions') payload.message = 'Thanks. Submissions are moderated before publishing.';
    return res.status(201).json(payload);
  } catch (err) {
    return next(err);
  }
}

/** GET /api/:collection */
collectionsRouter.get('/:collection', resolveEntity, requireAdmin, (req, res, next) => {
  try {
    const entity = getEntity(req.params.collection);
    if (!entity) throw notFound(`Unknown collection "${req.params.collection}"`);
    const result = list(req.params.collection, req.query);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

/** GET /api/:collection.csv - CSV export of the current filter. */
collectionsRouter.get('/:collection/export.csv', resolveEntity, requireAdmin, exportLimiter, (req, res, next) => {
  try {
    const name = req.params.collection;
    if (!getEntity(name)) throw notFound(`Unknown collection "${name}"`);
    const result = list(name, { ...req.query, limit: 200, offset: 0 });
    // Export everything matching the filter, in pages of 200.
    let rows = result.data;
    const total = result.page.total;
    for (let offset = 200; offset < total; offset += 200) {
      rows = rows.concat(list(name, { ...req.query, limit: 200, offset }).data);
    }
    const csv = toCsv(rows);
    record(req, { action: 'export_csv', entity: name, detail: { rows: rows.length } });
    res.setHeader('content-type', 'text/csv; charset=utf-8');
    res.setHeader('content-disposition', `attachment; filename="${name}-${new Date().toISOString().slice(0, 10)}.csv"`);
    res.setHeader('cache-control', 'no-store');
    res.send(csv);
  } catch (err) {
    next(err);
  }
});

/** GET /api/:collection/:id */
collectionsRouter.get('/:collection/:id', resolveEntity, requireAdmin, (req, res, next) => {
  try {
    res.json({ data: getOne(req.params.collection, req.params.id) });
  } catch (err) {
    next(err);
  }
});

/** POST /api/:collection */
collectionsRouter.post('/:collection', (req, res, next) => {
  const name = req.params.collection;
  const entity = getEntity(name);
  if (!entity) return next(notFound(`Unknown collection "${name}"`));

  if (entity.publicCreate) {
    return writeLimiter(req, res, (err) => {
      if (err) return next(err);
      req.body = {
        ...(req.body || {}),
        ip_hash: hashIp(req.ip),
        user_agent: (req.get('user-agent') || '').slice(0, 300),
      };
      return publicCreate(name, req, res, next);
    });
  }

  return requireAdmin(req, res, (err) => {
    if (err) return next(err);
    try {
      const row = create(name, req.body || {});
      record(req, {
        action: 'create',
        entity: name,
        entityId: row.id,
        status: 201,
        detail: { fields: Object.keys(req.body || {}) },
      });
      res.status(201).json({ data: row });
    } catch (e) {
      next(e);
    }
  });
});

/** PATCH /api/:collection/:id */
collectionsRouter.patch('/:collection/:id', resolveEntity, requireAdmin, (req, res, next) => {
  try {
    const row = patch(req.params.collection, req.params.id, req.body || {});
    record(req, {
      action: 'update',
      entity: req.params.collection,
      entityId: row.id,
      status: 200,
      detail: { fields: Object.keys(req.body || {}) },
    });
    res.json({ data: row });
  } catch (err) {
    next(err);
  }
});

/** PUT /api/:collection/:id - same as PATCH, kept for client compatibility. */
collectionsRouter.put('/:collection/:id', resolveEntity, requireAdmin, (req, res, next) => {
  try {
    const row = patch(req.params.collection, req.params.id, req.body || {});
    record(req, { action: 'update', entity: req.params.collection, entityId: row.id, status: 200, method: 'PUT' });
    res.json({ data: row });
  } catch (err) {
    next(err);
  }
});

/** DELETE /api/:collection/:id */
collectionsRouter.delete('/:collection/:id', resolveEntity, requireAdmin, (req, res, next) => {
  try {
    const row = remove(req.params.collection, req.params.id);
    record(req, {
      action: 'delete',
      entity: req.params.collection,
      entityId: req.params.id,
      status: 200,
      detail: { label: row.name || row.title || row.email || null },
    });
    res.json({ ok: true, deleted: req.params.id });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/ugc_submissions/:id/moderate
 * Approve or reject a submission. Publishing stamps published_at.
 */
collectionsRouter.post('/ugc_submissions/:id/moderate', requireAdmin, (req, res, next) => {
  try {
    const { status } = req.body || {};
    if (!['approved', 'rejected', 'pending'].includes(status)) {
      throw badRequest('status must be approved, rejected or pending');
    }
    const id = req.params.id;
    const db = getDb();
    const ts = now();
    const existing = db.prepare('SELECT id FROM ugc_submissions WHERE id = ?').get(id);
    if (!existing) throw notFound('Submission not found');
    db.prepare(`
      UPDATE ugc_submissions
      SET status = ?, moderated_at = ?, moderated_by = ?, updated_at = ?,
          published_at = CASE WHEN ? = 'approved' THEN COALESCE(published_at, ?) ELSE NULL END
      WHERE id = ?
    `).run(status, ts, req.actor, ts, status, ts, id);
    record(req, { action: 'moderate', entity: 'ugc_submissions', entityId: id, status: 200, detail: { status } });
    res.json({ data: getOne('ugc_submissions', id) });
  } catch (err) {
    next(err);
  }
});
