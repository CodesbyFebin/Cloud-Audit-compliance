import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(__dirname, '..');

dotenv.config({ path: path.join(ROOT, '.env') });

const env = process.env;
const isProd = env.NODE_ENV === 'production';

function bool(v, def = false) {
  if (v === undefined || v === '') return def;
  return ['1', 'true', 'yes', 'on'].includes(String(v).toLowerCase());
}
function int(v, def) {
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? n : def;
}
function list(v, def = []) {
  if (!v) return def;
  return v.split(',').map((s) => s.trim()).filter(Boolean);
}

const adminToken = (env.ADMIN_TOKEN || '').trim();

if (isProd && !adminToken) {
  // Refusing to boot is the safe failure mode: an open console in production is worse than downtime.
  console.error('[config] FATAL: ADMIN_TOKEN must be set when NODE_ENV=production.');
  process.exit(1);
}
if (isProd && adminToken.length < 24) {
  console.error('[config] FATAL: ADMIN_TOKEN must be at least 24 characters in production.');
  process.exit(1);
}

const ipSalt = (env.IP_HASH_SALT || '').trim();
if (isProd && ipSalt.length < 16) {
  // A fixed default salt makes stored IP hashes reversible by brute force, which
  // defeats the point of pseudonymising them.
  console.error('[config] FATAL: IP_HASH_SALT must be set to at least 16 characters when NODE_ENV=production.');
  process.exit(1);
}

export const config = {
  env: env.NODE_ENV || 'development',
  isProd,
  port: int(env.PORT, 3000),
  // Never expose an unauthenticated API on a public interface: without a token the
  // process binds to loopback only, so a misconfigured deploy is unreachable
  // rather than open.
  host: env.HOST || (adminToken ? '0.0.0.0' : '127.0.0.1'),
  trustProxy: env.TRUST_PROXY ?? (isProd ? '1' : 'loopback'),
  siteUrl: (env.SITE_URL || 'https://auditcompliance.cloud').replace(/\/$/, ''),
  adminToken,
  // Salt used to pseudonymise IPs before they are written to the database.
  ipSalt: ipSalt || 'auditcompliance-dev-salt',
  dbPath: env.DB_PATH ? path.resolve(ROOT, env.DB_PATH) : path.join(ROOT, 'backend', 'data', 'app.db'),
  frontendDir: path.join(ROOT, 'frontend'),
  corsOrigins: list(env.CORS_ORIGINS, []),
  logLevel: env.LOG_LEVEL || (isProd ? 'info' : 'debug'),
  // The 151 content pages are served from disk untouched. The lead/UGC widget is
  // attached at serve time so no HTML file is modified.
  widgetInject: bool(env.WIDGET_INJECT, true),
  widgetPaths: list(env.WIDGET_PATHS, [
    '/', '/demo', '/contact', '/pricing', '/reviews', '/submit-a-review',
    '/q-and-a', '/newsletter', '/webinars', '/support', '/case-studies', '/blog',
  ]),
  rateLimit: {
    windowMs: int(env.RATE_WINDOW_MS, 60_000),
    max: int(env.RATE_MAX, 300),
    authMax: int(env.RATE_AUTH_MAX, 20),
    writeMax: int(env.RATE_WRITE_MAX, 10),
  },
  bodyLimit: env.BODY_LIMIT || '256kb',
  demoMode: bool(env.DEMO_MODE, !isProd),
  version: '2.0.0',
};

/** Stable, non-reversible pseudonym for an IP address. */
export function hashIp(ip) {
  return crypto.createHash('sha256').update(`${config.ipSalt}:${ip || 'unknown'}`).digest('hex').slice(0, 32);
}

export function ensureDirs() {
  fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });
}
