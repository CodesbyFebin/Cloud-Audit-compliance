import { Router } from 'express';
import { getDb } from '../db/index.js';
import { config } from '../config.js';
import { adminTokenFingerprint } from '../lib/auth.js';

export const healthRouter = Router();

healthRouter.get('/health', (req, res) => {
  let dbOk = true;
  let dbError = null;
  try {
    getDb().prepare('SELECT 1').get();
  } catch (err) {
    dbOk = false;
    dbError = err.message;
  }
  res.status(dbOk ? 200 : 503).json({
    ok: dbOk,
    status: dbOk ? 'healthy' : 'degraded',
    service: 'auditcompliance-cloud',
    version: config.version,
    env: config.env,
    time: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
    database: dbOk ? 'ok' : 'error',
    ...(dbError ? { databaseError: dbError } : {}),
    authMode: config.adminToken ? 'admin-token' : 'open (development only)',
    requestId: req.id,
  });
});

healthRouter.get('/version', (req, res) => {
  res.json({
    name: 'auditcompliance-cloud',
    version: config.version,
    api: 'v1',
    auth: 'admin-token',
    tokenFingerprint: adminTokenFingerprint(),
  });
});
