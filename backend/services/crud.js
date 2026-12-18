import crypto from 'node:crypto';
import { getDb, now } from '../db/index.js';
import { getEntity } from './entities.js';
import { badRequest, notFound, unprocessable } from '../lib/errors.js';
import { schemas, patchSchemas, zodDetails } from '../lib/validate.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseListQuery(entity, query) {
  const limit = Math.min(Math.max(Number.parseInt(query.limit, 10) || 50, 1), 200);
  const offset = Math.max(Number.parseInt(query.offset, 10) || 0, 0);

  let sortKey = entity.defaultSort;
  let dir = 'DESC';
  if (typeof query.sort === 'string' && query.sort.trim()) {
    const raw = query.sort.trim();
    const desc = raw.startsWith('-');
    const key = desc ? raw.slice(1) : raw;
    if (!entity.sortable[key]) throw badRequest(`Cannot sort by "${key}"`);
    sortKey = (desc ? '-' : '') + key;
    dir = desc ? 'DESC' : 'ASC';
  }
  const sortColumn = entity.sortable[sortKey.replace(/^-/, '')];
  if (!sortColumn) throw badRequest('Invalid sort');

  const filters = {};
  for (const [param, column] of Object.entries(entity.filters)) {
    const v = query[param];
    if (v !== undefined && v !== '') filters[column] = String(v);
  }

  return {
    limit,
    offset,
    sortKey: sortKey.replace(/^-/, ''),
    sortColumn,
    sortDir: dir,
    filters,
    q: typeof query.q === 'string' ? query.q.trim().slice(0, 120) : '',
  };
}

export function list(name, query = {}) {
  const entity = getEntity(name);
  if (!entity) throw notFound(`Unknown collection "${name}"`);
  const { limit, offset, sortKey, sortColumn, sortDir, filters, q } = parseListQuery(entity, query);
  const db = getDb();

  const where = [];
  const params = {};

  for (const [column, value] of Object.entries(filters)) {
    where.push(`${entity.alias}.${column} = @f_${column}`);
    params[`f_${column}`] = value;
  }
  if (q && entity.search.length) {
    const parts = entity.search.map((col, i) => {
      params[`q_${i}`] = `%${q}%`;
      return `${entity.alias}.${col} LIKE @q_${i}`;
    });
    where.push(`(${parts.join(' OR ')})`);
  }

  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = db.prepare(`SELECT COUNT(*) AS n FROM ${entity.from} ${clause}`).get(params).n;

  const collate = (entity.textSort || []).includes(sortKey) ? ' COLLATE NOCASE' : '';

  const rows = db.prepare(`
    SELECT ${entity.select}
    FROM ${entity.from}
    ${clause}
    ORDER BY ${entity.alias}.${sortColumn}${collate} ${sortDir}, ${entity.alias}.${entity.idColumn} DESC
    LIMIT @limit OFFSET @offset
  `).all({ ...params, limit, offset });

  return { data: rows, page: { limit, offset, total, returned: rows.length } };
}

export function getOne(name, id) {
  const entity = getEntity(name);
  if (!entity) throw notFound(`Unknown collection "${name}"`);
  if (entity.idColumn === 'id' && !UUID_RE.test(id)) throw badRequest('Invalid id');
  const row = getDb()
    .prepare(`SELECT ${entity.select} FROM ${entity.from} WHERE ${entity.alias}.${entity.idColumn} = ?`)
    .get(id);
  if (!row) throw notFound(`${entity.label} record not found`);
  return row;
}

function validate(name, payload, { partial = false } = {}) {
  const schema = partial ? patchSchemas[name] : schemas[name];
  const parsed = schema.safeParse(payload ?? {});
  if (!parsed.success) throw unprocessable('Validation failed', zodDetails(parsed.error));
  const value = parsed.data;
  // Drop undefined keys so a PATCH never blanks a column by accident.
  for (const key of Object.keys(value)) if (value[key] === undefined) delete value[key];
  return value;
}

function pickColumns(entity, value) {
  const out = {};
  for (const col of entity.columns) if (Object.hasOwn(value, col)) out[col] = value[col];
  return out;
}

export function create(name, payload, extra = {}) {
  const entity = getEntity(name);
  if (!entity) throw notFound(`Unknown collection "${name}"`);
  const value = validate(name, payload);
  const row = pickColumns(entity, value);
  // Server-side metadata (ip_hash, user_agent) is never taken from the request body.
  for (const key of ['ip_hash', 'user_agent']) {
    if (extra[key] !== undefined && entity.columns.includes(key)) row[key] = extra[key];
  }
  const id = crypto.randomUUID();
  const ts = now();
  const db = getDb();

  const cols = ['id', ...Object.keys(row), 'created_at', 'updated_at'];
  const placeholders = cols.map((c) => `@${c}`).join(', ');

  try {
    db.prepare(`INSERT INTO ${entity.table} (${cols.join(', ')}) VALUES (${placeholders})`).run({
      id, ...row, created_at: ts, updated_at: ts,
    });
  } catch (err) {
    throw translateSqlError(err, entity);
  }
  return getOne(name, id);
}

export function patch(name, id, payload) {
  const entity = getEntity(name);
  if (!entity) throw notFound(`Unknown collection "${name}"`);
  getOne(name, id); // existence + id format check
  const value = validate(name, payload, { partial: true });
  const row = pickColumns(entity, value);
  const keys = Object.keys(row);
  if (keys.length === 0) throw badRequest('No updatable fields supplied');

  const sets = keys.map((k) => `${k} = @${k}`).join(', ');
  try {
    getDb().prepare(`UPDATE ${entity.table} SET ${sets}, updated_at = @updated_at WHERE ${entity.idColumn} = @id`)
      .run({ ...row, updated_at: now(), id });
  } catch (err) {
    throw translateSqlError(err, entity);
  }
  return getOne(name, id);
}

export function remove(name, id) {
  const entity = getEntity(name);
  if (!entity) throw notFound(`Unknown collection "${name}"`);
  const existing = getOne(name, id);
  getDb().prepare(`DELETE FROM ${entity.table} WHERE ${entity.idColumn} = ?`).run(id);
  return existing;
}

/** Map SQLite constraint errors onto clean API errors. */
function translateSqlError(err, entity) {
  const msg = String(err.message || '');
  if (msg.includes('FOREIGN KEY')) {
    return unprocessable('Related record does not exist (check the framework code or control id)', [
      { field: 'reference', message: msg },
    ]);
  }
  if (msg.includes('UNIQUE')) {
    return unprocessable(`Duplicate ${entity.label} record`, [{ field: 'ref', message: 'This reference already exists for that framework' }]);
  }
  if (msg.includes('CHECK')) {
    return unprocessable('Value rejected by a database constraint', [{ field: 'status', message: msg }]);
  }
  return err;
}

export function toCsv(rows) {
  if (!rows.length) return '';
  const headers = Object.keys(rows[0]);
  const cell = (v) => {
    if (v === null || v === undefined) return '';
    const s = String(v);
    // Neutralise spreadsheet formula injection.
    const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
    return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  return [headers.join(','), ...rows.map((r) => headers.map((h) => cell(r[h])).join(','))].join('\r\n');
}
