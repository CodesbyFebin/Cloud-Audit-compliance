import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Start a throwaway server with its own database file. */
export async function startServer(overrides = {}) {
  const dbDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ac-test-'));
  const port = 3300 + Math.floor(Math.random() * 400);
  const env = {
    ...process.env,
    NODE_ENV: 'development',
    PORT: String(port),
    HOST: '127.0.0.1',
    DB_PATH: path.join(dbDir, 'test.db'),
    ADMIN_TOKEN: 'test-token-0123456789-abcdefghij',
    IP_HASH_SALT: 'test-salt',
    LOG_LEVEL: 'error',
    WIDGET_INJECT: '0',
    ...overrides,
  };

  const child = spawn(process.execPath, [path.join(ROOT, 'backend', 'server.js')], {
    env,
    cwd: ROOT,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let output = '';
  child.stdout.on('data', (d) => { output += d; });
  child.stderr.on('data', (d) => { output += d; });

  const base = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 20_000;
  for (;;) {
    if (Date.now() > deadline) {
      child.kill('SIGKILL');
      throw new Error(`Server did not start in time:\n${output}`);
    }
    try {
      const res = await fetch(`${base}/api/health`);
      if (res.ok) break;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 120));
  }

  return {
    base,
    token: env.ADMIN_TOKEN,
    stop() {
      child.kill('SIGTERM');
      try { fs.rmSync(dbDir, { recursive: true, force: true }); } catch { /* ignore */ }
    },
    async request(pathname, { method = 'GET', body, token, headers = {} } = {}) {
      const res = await fetch(base + pathname, {
        method,
        headers: {
          ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
          ...(token ? { 'x-admin-token': token } : {}),
          ...headers,
        },
        body: body !== undefined ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
      });
      const text = await res.text();
      let json;
      try { json = JSON.parse(text); } catch { json = null; }
      return { status: res.status, headers: res.headers, text, json };
    },
  };
}

/** Delete every row in the mutable collections so a test can start from a known state. */
export async function wipe(srv) {
  for (const collection of ['evidence', 'controls', 'agents', 'leads', 'ugc_submissions', 'incidents']) {
    const list = await srv.request(`/api/${collection}?limit=200`, { token: srv.token });
    for (const row of list.json.data) {
      await srv.request(`/api/${collection}/${row.id}`, { method: 'DELETE', token: srv.token });
    }
  }
}

export { ROOT };
