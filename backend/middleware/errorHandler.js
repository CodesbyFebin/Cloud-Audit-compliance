import { HttpError } from '../lib/errors.js';
import { logger } from '../lib/logger.js';
import { config } from '../config.js';

export function notFoundHandler(req, res) {
  res.status(404).json({ error: 'not_found', message: `No API route for ${req.method} ${req.path}`, requestId: req.id });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  const status = err instanceof HttpError ? err.status : Number(err.status) || 500;

  if (status >= 500) {
    logger.error('request_failed', {
      requestId: req.id,
      method: req.method,
      path: req.originalUrl,
      message: err.message,
      stack: config.isProd ? undefined : err.stack,
    });
  } else {
    logger.debug('request_rejected', {
      requestId: req.id,
      method: req.method,
      path: req.originalUrl,
      status,
      code: err.code,
    });
  }

  if (res.headersSent) return;

  const body = {
    error: err.code || (status >= 500 ? 'internal_error' : 'error'),
    message: status >= 500 && config.isProd ? 'Internal server error' : err.message,
    requestId: req.id,
  };
  if (err.details) body.details = err.details;

  // Malformed JSON from express.json() surfaces as a SyntaxError with a status.
  if (err.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'invalid_json', message: 'Request body is not valid JSON', requestId: req.id });
    return;
  }
  if (err.type === 'entity.too.large') {
    res.status(413).json({ error: 'payload_too_large', message: `Body exceeds ${config.bodyLimit}`, requestId: req.id });
    return;
  }

  res.status(status).json(body);
}
