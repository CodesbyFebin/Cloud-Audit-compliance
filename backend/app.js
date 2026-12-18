import express from 'express';
import compression from 'compression';
import path from 'node:path';
import fs from 'node:fs';

import { config } from './config.js';
import { migrate } from './db/migrate.js';
import { requestId } from './middleware/requestId.js';
import { helmetMiddleware, securityHeaders, corsMiddleware } from './middleware/security.js';
import { globalLimiter } from './middleware/rateLimit.js';
import { staticMiddleware, negotiateMarkdown, notFoundPage } from './middleware/static.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';
import { logger } from './lib/logger.js';

import { healthRouter } from './routes/health.js';
import { collectionsRouter } from './routes/collections.js';
import { publicRouter } from './routes/public.js';
import { overviewRouter } from './routes/overview.js';
import { adminRouter } from './routes/admin.js';

export function createApp({ runMigrations = true } = {}) {
  if (runMigrations) migrate({ silent: true });

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);
  app.set('etag', 'weak');

  app.use(requestId);
  app.use(helmetMiddleware);
  app.use(securityHeaders);
  app.use(compression());

  // Minimal request log (no bodies, no tokens).
  app.use((req, res, next) => {
    const started = process.hrtime.bigint();
    res.on('finish', () => {
      const ms = Number(process.hrtime.bigint() - started) / 1e6;
      logger.info('request', {
        requestId: req.id,
        method: req.method,
        path: req.path,
        status: res.statusCode,
        ms: Math.round(ms),
      });
    });
    next();
  });

  app.use('/api', globalLimiter, corsMiddleware);
  app.use('/api', express.json({ limit: config.bodyLimit }));
  app.use('/api', express.urlencoded({ extended: false, limit: config.bodyLimit }));

  app.use('/api', healthRouter);
  app.use('/api', publicRouter);
  app.use('/api', overviewRouter);
  app.use('/api', adminRouter);
  app.use('/api', collectionsRouter);
  app.use('/api', notFoundHandler);

  // Static site: 151 pages served from disk, unchanged.
  app.use(negotiateMarkdown);
  app.use(express.static(config.frontendDir, { index: 'index.html', redirect: false, fallthrough: true }));

  // Long-lived asset cache for the shared JS/CSS.
  app.use('/assets', (req, res, next) => {
    res.setHeader('cache-control', 'public, max-age=86400');
    next();
  }, express.static(path.join(config.frontendDir, 'assets'), { fallthrough: true }));

  app.use(staticMiddleware);
  app.use(notFoundPage);
  app.use(errorHandler);

  // Fail loudly at boot if the web root is missing.
  if (!fs.existsSync(config.frontendDir)) {
    logger.warn('frontend_missing', { dir: config.frontendDir });
  }

  return app;
}
