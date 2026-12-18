import helmet from 'helmet';
import cors from 'cors';
import { config } from '../config.js';

/**
 * Content-Security-Policy: the 151 static pages use inline <style> and two
 * inline <script> blocks (the JSON-LD payload and a tiny analytics helper), so
 * inline styles and inline scripts must stay allowed for those documents.
 * Everything else is locked to 'self'. No third-party frames or objects.
 */
const staticPageCsp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https:",
  "font-src 'self'",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

/** The console ships its own JS/CSS files, so it does not need inline script. */
const consoleCsp = staticPageCsp.replace("script-src 'self' 'unsafe-inline'", "script-src 'self'");

export function securityHeaders(req, res, next) {
  const isConsole = req.path.startsWith('/console');
  res.setHeader('Content-Security-Policy', isConsole ? consoleCsp : staticPageCsp);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('X-Frame-Options', 'DENY');
  if (config.isProd) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
}

/** helmet handles the parts that are easy to get subtly wrong. */
export const helmetMiddleware = helmet({
  contentSecurityPolicy: false, // set explicitly above
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: 'same-origin' },
  referrerPolicy: false,
  hsts: false,
});

export const corsMiddleware = cors({
  origin(origin, cb) {
    if (!origin) return cb(null, true); // same-origin, curl, server-to-server
    if (config.corsOrigins.length === 0) return cb(null, false);
    return cb(null, config.corsOrigins.includes(origin));
  },
  methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['content-type', 'x-admin-token', 'authorization', 'x-request-id'],
  exposedHeaders: ['x-request-id', 'rate-limit-remaining'],
  maxAge: 600,
});
