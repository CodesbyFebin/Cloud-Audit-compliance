-- 001_init.sql - initial schema for AuditCompliance.cloud
PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS frameworks (
  code        TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  region      TEXT,
  description TEXT,
  sort_order  INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS controls (
  id          TEXT PRIMARY KEY,
  ref         TEXT,
  name        TEXT NOT NULL,
  description TEXT,
  framework   TEXT NOT NULL REFERENCES frameworks(code) ON UPDATE CASCADE,
  owner       TEXT,
  status      TEXT NOT NULL DEFAULT 'not_started'
              CHECK (status IN ('passing','failing','in_progress','not_started')),
  due_date    TEXT,
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_controls_framework ON controls(framework);
CREATE INDEX IF NOT EXISTS ix_controls_status ON controls(status);
CREATE UNIQUE INDEX IF NOT EXISTS ux_controls_framework_ref
  ON controls(framework, ref) WHERE ref IS NOT NULL;

CREATE TABLE IF NOT EXISTS evidence (
  id           TEXT PRIMARY KEY,
  control_id   TEXT REFERENCES controls(id) ON DELETE SET NULL,
  name         TEXT NOT NULL,
  type         TEXT,
  source       TEXT,
  status       TEXT NOT NULL DEFAULT 'pending'
               CHECK (status IN ('verified','pending','expired','rejected')),
  collected_at TEXT,
  expires_at   TEXT,
  url          TEXT,
  sha256       TEXT,
  notes        TEXT,
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_evidence_control ON evidence(control_id);
CREATE INDEX IF NOT EXISTS ix_evidence_status ON evidence(status);

CREATE TABLE IF NOT EXISTS agents (
  id           TEXT PRIMARY KEY,
  name         TEXT NOT NULL,
  kind         TEXT NOT NULL DEFAULT 'ai_agent'
               CHECK (kind IN ('ai_agent','mcp_server','integration')),
  vendor       TEXT,
  owner        TEXT,
  risk         TEXT NOT NULL DEFAULT 'medium'
               CHECK (risk IN ('low','medium','high','critical')),
  status       TEXT NOT NULL DEFAULT 'active'
               CHECK (status IN ('active','suspended','retired')),
  scopes       TEXT,
  last_seen_at TEXT,
  notes        TEXT,
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_agents_kind ON agents(kind);
CREATE INDEX IF NOT EXISTS ix_agents_risk ON agents(risk);

CREATE TABLE IF NOT EXISTS leads (
  id         TEXT PRIMARY KEY,
  name       TEXT,
  email      TEXT NOT NULL,
  company    TEXT,
  message    TEXT,
  source     TEXT,
  status     TEXT NOT NULL DEFAULT 'new'
             CHECK (status IN ('new','contacted','qualified','closed','spam')),
  ip_hash    TEXT,
  user_agent TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_leads_status ON leads(status);
CREATE INDEX IF NOT EXISTS ix_leads_email ON leads(email);
CREATE INDEX IF NOT EXISTS ix_leads_created ON leads(created_at);

CREATE TABLE IF NOT EXISTS ugc_submissions (
  id            TEXT PRIMARY KEY,
  name          TEXT,
  email         TEXT,
  type          TEXT NOT NULL DEFAULT 'review'
                CHECK (type IN ('review','question','case_study')),
  title         TEXT NOT NULL,
  body          TEXT NOT NULL,
  rating        INTEGER CHECK (rating IS NULL OR (rating BETWEEN 1 AND 5)),
  status        TEXT NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending','approved','rejected')),
  moderated_by  TEXT,
  moderated_at  TEXT,
  published_at  TEXT,
  ip_hash       TEXT,
  user_agent    TEXT,
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_ugc_status ON ugc_submissions(status);
CREATE INDEX IF NOT EXISTS ix_ugc_type ON ugc_submissions(type);

CREATE TABLE IF NOT EXISTS incidents (
  id          TEXT PRIMARY KEY,
  title       TEXT NOT NULL,
  service     TEXT,
  severity    TEXT NOT NULL DEFAULT 'minor'
              CHECK (severity IN ('minor','major','critical','maintenance')),
  status      TEXT NOT NULL DEFAULT 'investigating'
              CHECK (status IN ('investigating','identified','monitoring','resolved')),
  summary     TEXT,
  started_at  TEXT,
  resolved_at TEXT,
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_incidents_status ON incidents(status);

CREATE TABLE IF NOT EXISTS seo_checklist (
  key        TEXT PRIMARY KEY,
  label      TEXT NOT NULL,
  done       INTEGER NOT NULL DEFAULT 0 CHECK (done IN (0,1)),
  note       TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key        TEXT PRIMARY KEY,
  value      TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- Append-only audit trail. No UPDATE or DELETE is ever issued against it.
CREATE TABLE IF NOT EXISTS audit_log (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  ts         TEXT NOT NULL,
  actor      TEXT NOT NULL,
  action     TEXT NOT NULL,
  entity     TEXT,
  entity_id  TEXT,
  status     INTEGER,
  ip_hash    TEXT,
  request_id TEXT,
  detail     TEXT
);
CREATE INDEX IF NOT EXISTS ix_audit_ts ON audit_log(ts DESC);
CREATE INDEX IF NOT EXISTS ix_audit_entity ON audit_log(entity, entity_id);

CREATE TRIGGER IF NOT EXISTS audit_log_no_update
BEFORE UPDATE ON audit_log
BEGIN
  SELECT RAISE(ABORT, 'audit_log is append-only');
END;

CREATE TRIGGER IF NOT EXISTS audit_log_no_delete
BEFORE DELETE ON audit_log
BEGIN
  SELECT RAISE(ABORT, 'audit_log is append-only');
END;
