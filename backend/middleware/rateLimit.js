import rateLimit from 'express-rate-limit';
import { config } from '../config.js';

const handler = (req, res) => {
  res.status(429).json({
    error: 'rate_limited',
    message: 'Too many requests. Please slow down and try again shortly.',
    requestId: req.id,
  });
};

const base = {
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler,
};

/** Broad limiter for every request. */
export const globalLimiter = rateLimit({
  ...base,
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.max,
});

/** Token verification is brute-force sensitive. */
export const authLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  max: config.rateLimit.authMax,
  skipSuccessfulRequests: true,
});

/** Public form submissions. */
export const writeLimiter = rateLimit({
  ...base,
  windowMs: 10 * 60 * 1000,
  max: config.rateLimit.writeMax,
});

/** Heavy read endpoints (CSV export, audit log). */
export const exportLimiter = rateLimit({
  ...base,
  windowMs: 60 * 1000,
  max: 20,
});
