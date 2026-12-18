# Security Policy

## Supported version

Only the latest `main` release is supported while AuditCompliance.cloud is
pre-1.0.

## Reporting

Do not open public issues containing vulnerabilities, credentials, tenant data,
or evidence artifacts. Use GitHub private vulnerability reporting for this
repository, or the security contact published on auditcompliance.cloud.

Please include the `x-request-id` response header from any request involved. Every
API response carries one and the server log line carries the same value.

## Security boundaries

Implemented and covered by tests:

- A single shared admin token is required for every API read and write, except
  `POST /api/leads` and `POST /api/ugc_submissions`. It is compared in constant
  time against a SHA-256 digest and is never stored or logged; the audit log keeps
  a 12-character fingerprint.
- The process refuses to start when `NODE_ENV=production` and `ADMIN_TOKEN` is
  missing or shorter than 24 characters.
- The audit trail is append-only: database triggers abort any `UPDATE` or
  `DELETE` against `audit_log`.
- All input passes Zod validation; SQL is always parameterised; sort columns are
  allow-listed.
- Rate limits: 300 requests/minute general, 20 failed token checks per 15 minutes,
  10 public submissions per 10 minutes.
- Public form submissions are forced to `new`/`pending` server-side and cannot
  self-approve. Honeypot field, minimum submission time, link-count limit.
- Visitor IPs are stored only as salted SHA-256 hashes. Set a unique
  `IP_HASH_SALT` per deployment.
- CSRF is not applicable to the API (no cookie auth). CORS is same-origin by
  default; `CORS_ORIGINS` is an explicit allowlist.

Not implemented, and therefore not claimed:

- Per-user accounts, MFA, session revocation
- Multi-tenancy or tenant isolation
- Per-user RBAC
- Evidence object storage with immutable versions
- Independent audit, certification, or attestation of any kind
- High availability: SQLite is a single writer, suited to one instance

## Disclosure principles

- Never publish secrets or customer evidence. No credential belongs in the
  repository; `legacy/kubernetes/*.yaml` contains base64-encoded *placeholders*
  from the previous attempt and should not be treated as a pattern to copy.
- Never represent readiness software as an independent audit opinion.
- Never claim certification without verified evidence.
- Never show a visitor a generated or simulated compliance score.
