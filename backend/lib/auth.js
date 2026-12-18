import crypto from 'node:crypto';
import { config } from '../config.js';
import { unauthorized } from './errors.js';

const sha = (s) => crypto.createHash('sha256').update(s, 'utf8').digest();

/** Constant-time comparison of two secrets. */
export function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const ha = sha(a);
  const hb = sha(b);
  return crypto.timingSafeEqual(ha, hb);
}

export function tokenFromRequest(req) {
  const header = req.get('x-admin-token');
  if (header) return header.trim();
  const auth = req.get('authorization') || '';
  const m = auth.match(/^Bearer\s+(.+)$/i);
  return m ? m[1].trim() : '';
}

export function isValidToken(token) {
  if (!config.adminToken) return false;
  if (!token) return false;
  return safeEqual(token, config.adminToken);
}

/**
 * Guards every non-public route. When ADMIN_TOKEN is unset (development only)
 * the API stays open and the actor is recorded as "dev-anonymous".
 */
export function requireAdmin(req, res, next) {
  if (!config.adminToken) {
    if (config.isProd) return next(unauthorized());
    req.actor = 'dev-anonymous';
    return next();
  }
  const token = tokenFromRequest(req);
  if (!isValidToken(token)) {
    return next(unauthorized('Valid x-admin-token header required'));
  }
  // Only a stable fingerprint of the token is ever logged.
  req.actor = `admin:${sha(token).toString('hex').slice(0, 12)}`;
  return next();
}

export const adminTokenFingerprint = () =>
  config.adminToken ? sha(config.adminToken).toString('hex').slice(0, 12) : null;
