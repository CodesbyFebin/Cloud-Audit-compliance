-- 003_demo_flag.sql - marks rows created by the demo seeder so they can be removed cleanly
ALTER TABLE controls  ADD COLUMN demo INTEGER NOT NULL DEFAULT 0;
ALTER TABLE evidence  ADD COLUMN demo INTEGER NOT NULL DEFAULT 0;
ALTER TABLE agents    ADD COLUMN demo INTEGER NOT NULL DEFAULT 0;
ALTER TABLE incidents ADD COLUMN demo INTEGER NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS ix_controls_demo ON controls(demo);
