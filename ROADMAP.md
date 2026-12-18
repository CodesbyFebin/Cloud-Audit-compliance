# AuditCompliance.cloud Roadmap

## NOW — shipped in this repository

- Single Node process serving the site, the API and the console
- SQLite with versioned migrations, foreign keys and CHECK constraints
- Admin-token authentication on every read and write, constant-time compared,
  fail-fast in production
- Append-only audit trail with database triggers that reject UPDATE and DELETE
- Per-collection validation, pagination, allow-listed sorting, CSV export
- Three rate-limit tiers; honeypot and link checks on public forms; salted IP hashes
- Authenticated console: controls, evidence, AI agents and MCP, leads, UGC
  moderation, incidents, framework readiness, SEO checklist, audit log, settings
- 151 pages served byte-identical, markdown twins, server-side redirects
- 44 end-to-end tests plus a page crawl and link audit in CI
- The fabricated "free audit" endpoint removed; no simulated compliance score is
  shown to a visitor

## NEXT — production blockers, in priority order

1. **Users and sessions.** Replace the shared token with accounts, password
   hashing, MFA and session revocation. The seam is `backend/lib/auth.js`.
2. **Organizations and tenant isolation.** Workspaces, membership, and a
   tenant-scoped query layer across API, database, files and jobs.
3. **Explicit RBAC permission engine.** Owner, admin, auditor, viewer, with
   per-permission checks rather than role-name checks.
4. **Evidence Vault with immutable versions.** Private object storage, SHA-256
   per artefact, write-once versions, signed download URLs.
5. **PostgreSQL.** Move off SQLite when a second instance or a second writer
   appears. `backend/db/index.js` is the only file that knows the driver.
6. **Control tests, findings, remediation, verification.** The chain from a
   failing control to a closed finding with evidence attached.
7. **Audit snapshots and replay.** Signed periodic snapshots of the audit trail,
   with restore verification.
8. **Backup and restore drills.** Scheduled `.backup`, off-host storage, and a
   tested restore, not just a backup job.
9. **Collectors.** Cloud, identity, code and log connectors that file evidence
   automatically.
10. **Security tests.** Authorization, tenant isolation and evidence-integrity
    tests, run in CI on every push.

## LATER

- Compliance Copilot over the evidence graph, with citations and no unsupported claims
- Framework version tracking and change diffs
- Auditor workspace and read-only external access with expiry
- Status page driven by real incident records
