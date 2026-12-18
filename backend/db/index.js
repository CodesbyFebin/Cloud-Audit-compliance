import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { config, ensureDirs } from '../config.js';

ensureDirs();

let db;

export function getDb() {
  if (db) return db;
  db = new Database(config.dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');
  db.pragma('synchronous = NORMAL');
  return db;
}

export function closeDb() {
  if (db) {
    db.close();
    db = undefined;
  }
}

export const now = () => new Date().toISOString();

/** Run a function inside an immediate transaction. */
export function tx(fn) {
  const d = getDb();
  return d.transaction(fn)();
}

/** Delete the database files (used by tests). */
export function resetDbFiles() {
  closeDb();
  for (const suffix of ['', '-wal', '-shm']) {
    const f = config.dbPath + suffix;
    if (fs.existsSync(f)) fs.unlinkSync(f);
  }
  fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });
}
