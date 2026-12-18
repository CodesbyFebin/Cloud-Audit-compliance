import { getDb, now } from '../db/index.js';
import { hashIp } from '../config.js';
import { logger } from './logger.js';

const insert = () => getDb().prepare(`
  INSERT INTO audit_log (ts, actor, action, entity, entity_id, status, ip_hash, request_id, detail)
  VALUES (@ts, @actor, @action, @entity, @entity_id, @status, @ip_hash, @request_id, @detail)
`);

const MAX_DETAIL = 4000;

/**
 * Append one entry to the audit trail. Never throws: a failed audit write is
 * logged but must not take down the request that caused it.
 */
export function record(req, { action, entity = null, entityId = null, status = null, detail = null }) {
  try {
    const ip = req?.ip || req?.socket?.remoteAddress || null;
    let detailText = null;
    if (detail !== null && detail !== undefined) {
      detailText = typeof detail === 'string' ? detail : JSON.stringify(detail);
      if (detailText.length > MAX_DETAIL) detailText = `${detailText.slice(0, MAX_DETAIL)}…[truncated]`;
    }
    insert().run({
      ts: now(),
      actor: req?.actor || 'anonymous',
      action,
      entity,
      entity_id: entityId,
      status,
      ip_hash: ip ? hashIp(ip) : null,
      request_id: req?.id || null,
      detail: detailText,
    });
  } catch (err) {
    logger.error('audit_write_failed', { message: err.message, action, entity });
  }
}

export function listAudit({ limit = 50, offset = 0, entity, action, since } = {}) {
  const db = getDb();
  const where = [];
  const params = {};
  if (entity) { where.push('entity = @entity'); params.entity = entity; }
  if (action) { where.push('action = @action'); params.action = action; }
  if (since) { where.push('ts >= @since'); params.since = since; }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = db.prepare(`SELECT COUNT(*) AS n FROM audit_log ${clause}`).get(params).n;
  const rows = db.prepare(`
    SELECT id, ts, actor, action, entity, entity_id AS entityId, status, ip_hash AS ipHash, request_id AS requestId, detail
    FROM audit_log ${clause}
    ORDER BY id DESC LIMIT @limit OFFSET @offset
  `).all({ ...params, limit, offset });
  return { rows, total };
}
