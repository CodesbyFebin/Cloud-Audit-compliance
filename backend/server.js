import { createApp } from './app.js';
import { config } from './config.js';
import { logger } from './lib/logger.js';
import { closeDb } from './db/index.js';

const app = createApp();

const server = app.listen(config.port, config.host, () => {
  logger.info('server_started', {
    url: `http://localhost:${config.port}`,
    env: config.env,
    console: `http://localhost:${config.port}/console`,
    auth: config.adminToken ? 'admin-token' : 'open (development only)',
    db: config.dbPath,
    version: config.version,
  });
  if (!config.adminToken && !config.isProd) {
    logger.warn('admin_token_unset', { message: 'API is open in development. Set ADMIN_TOKEN in .env for parity with production.' });
  }
});

server.keepAliveTimeout = 65_000;
server.headersTimeout = 66_000;

function shutdown(signal) {
  logger.info('shutdown_started', { signal });
  server.close(() => {
    closeDb();
    logger.info('shutdown_complete', { signal });
    process.exit(0);
  });
  // Do not hang forever on a stuck socket.
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('unhandledRejection', (reason) => {
  logger.error('unhandled_rejection', { reason: String(reason) });
});
