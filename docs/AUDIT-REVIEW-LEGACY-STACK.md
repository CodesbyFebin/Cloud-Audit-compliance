# Audit review — legacy FastAPI + Next.js stack

**Subject:** the code now in `legacy/` (commit `2227837`, previously the whole repository)
**Review date:** 19 December 2026
**Status:** superseded. Replaced by the Node/Express/SQLite stack at the repository root.
**Method:** read every file in `legacy/`, ran nothing, changed nothing.

---

## Summary

The previous attempt had the right instincts and the wrong foundation. The data
model is thoughtful (a strict enum for violation types, a constrained output schema
so an LLM cannot invent a category), the zero-retention *intent* is genuinely good
design, and the framework chain in the roadmap is still the right thing to build.
None of it was connected to anything that could hold data, and the user-facing
half told visitors things that were not true.

Two findings matter more than the rest, and both are about honesty rather than
engineering:

1. **`frontend-next/src/pages/api/fake-audit.ts` invented compliance scores with
   `Math.random()`** and told the visitor "Free 24-hour audit completed
   successfully", with `evidence_available: true` and a `report_url` that does not
   exist.
2. **The form in front of it asked for live credentials** — `slack_token`,
   `github_repo`, `aws_role` — for an audit that never ran. A compliance vendor
   asking for a Slack token in exchange for a fabricated score is the kind of thing
   that ends a company, not just a release.

| Severity | Count |
| --- | --- |
| Critical | 3 |
| High | 4 |
| Medium | 5 |
| Low | 2 |

---

## Critical

### L-01 — Compliance scores were generated at random and presented as audit results

`frontend-next/src/pages/api/fake-audit.ts`:

```ts
if (data.slack_token) violations += 3;
if (data.github_repo) violations += 5;
if (data.aws_role) violations += 2;
violations += Math.floor(Math.random() * 10);
critical = Math.floor(violations * 0.3);
const score = Math.max(0, 100 - violations * 2 - critical * 5);
```

The response then claims `message: 'Free 24-hour audit completed successfully'`,
`evidence_available: true`, and `report_url: /reports/${runId}.pdf`. The delay
(`setTimeout` of 1.5–2.5 s) is there to make it feel real. Nothing was audited, no
report exists, and the score is a function of `Math.random()`.

This breaks the repository's own stated release rule — *no compliance claim may be
represented as verified without supporting evidence* — in the one place a
prospective customer would trust most.

**Resolved by removal.** The replacement has no score generator. What a visitor
sees is either a real record from the database or nothing.

### L-02 — The demo form collected live third-party credentials

`index.tsx` renders fields for `slack_token`, `github_repo` and `aws_role` and
posts them to the fake endpoint, which discards them. The visitor is asked to hand
over production secrets in exchange for a made-up number, over a channel with no
stated handling policy. Whatever the intent, the effect is a credential-harvesting
form.

**Resolved by removal.** The replacement's public form asks for a work email, a
name, a company and a message. Nothing else.

### L-03 — The ingest API accepted anonymous writes from any origin

`backend-python/app/main.py`:

```py
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_credentials=True,
                   allow_methods=["*"], allow_headers=["*"])
```

`allow_origins=["*"]` together with `allow_credentials=True` is invalid per the
CORS spec (browsers reject the combination) and dangerous in intent. On top of
that, `ingest_webhook` declares `x_api_key: Optional[str] = Header(None)` and never
reads it. Anyone could POST telemetry — the raw text of a company's Slack messages —
into the pipeline.

**Resolved.** CORS is same-origin by default with an explicit allowlist; every
write needs the admin token, and the two anonymous endpoints are rate limited,
honeypotted and validated.

---

## High

### L-04 — All data lived in a process-local dictionary

```py
class MockDB:
    _violations = {}
    _traces = {}
```

Every scan result was lost on restart or deploy. The dictionary was unbounded, had
no tenant boundary, and would not survive a second worker process — of which the
Dockerfile started four.

**Resolved.** SQLite with a real schema, foreign keys, CHECK constraints and
migrations. `db.py`'s SQLAlchemy engine, which pointed at a Postgres that was never
used, is gone.

### L-05 — The API said "scanned" before anything was scanned

`ingest_webhook` returned `IngestResponse(status="queued", scanned=True)` and `202`
immediately, handing the work to a `BackgroundTask`. If the scan then failed, the
failure was logged and dropped — the client had already been told the payload was
scanned. An ingest pipeline that cannot tell you whether it worked is not an audit
trail.

**Resolved.** Writes are synchronous and return the stored record. Failures return
a 4xx/5xx with a request id; the audit log records what was attempted.

### L-06 — "Zero retention" was contradicted in four places

The ingest docstring promises: *"Original content deleted after processing"*,
*"Raw payload is hashed"*, *"NO raw text stored"*. In practice:

1. `AIComplianceAuditResult.evidence_snippet` is defined as *"Exact substring that
   triggered the violation"*, and the regex fallback fills it with up to 100
   characters of the matched secret — so the leaked credential is retained by
   design.
2. `workers/tasks.py` defines `scan_payload(content: str, ...)`, which means the
   raw text is serialised into Redis as a task argument and into the result
   backend. The broker keeps it.
3. `background_tasks.add_task(scan_payload_background, payload, ...)` holds the
   full payload, `raw_text` included, in memory for the life of the request.
4. `del content` at the end of `classify()` does nothing: the caller still holds
   the reference and CPython will not free the string.

The intent was right. The implementation never matched the claim, and a security
reviewer reading the docstring would have believed the opposite of what the code
does.

**Not carried forward.** The replacement stores a hash and a name for an evidence
artefact, and never stores the artefact itself.

### L-07 — Cross-tenant collisions in the trace id

```py
content_hash = hashlib.sha256(payload.raw_text.encode()).hexdigest()
trace_id = f"trace-{content_hash[:12]}"
```

The trace id is derived from the content alone. Two organisations submitting the
same text — a shared template, a common error message, a copied API key — produce
the same `trace_id`, and `MockDB.save_violation(trace_id, ...)` overwrites the
first organisation's record with the second's. In a multi-tenant product that is a
data-integrity failure with a compliance consequence.

**Resolved.** Records are keyed by a random UUID; the tenant is a column, not a
prefix.

---

## Medium

### L-08 — The root endpoint claimed "production-ready"

```py
@app.get("/")
async def root():
    return {"message": "Welcome...", "version": "0.1.0-alpha", "status": "production-ready"}
```

`README.md` and `SECURITY.md` both say the opposite, in careful language, and
`ROADMAP.md` lists twelve production blockers. The API contradicted its own
governance documents in a machine-readable field.

**Resolved.** `/api/health` reports `status: healthy` about the process, and
`authMode` about the configuration. Nothing claims production readiness.

### L-09 — Internal errors were returned to the caller

```py
raise HTTPException(status_code=500, detail=f"Data ingestion pipeline error: {str(e)}")
```

Exception text from the ingestion path — including database and provider errors —
was returned verbatim to an unauthenticated caller.

**Resolved.** 5xx responses return a generic message plus a `requestId`; the detail
goes to the structured log.

### L-10 — The CI workflow could not have passed

`.github/workflows/ci.yml` ran `npm install`, `npm run typecheck`,
`npm run content:audit`, `npm run build` — and the repository had no root
`package.json`. The first step fails, so the workflow never verified anything. Both pushes to
`main` — `9f0954a` and `2227837` — show a failed run, which means the repository has
carried a red CI badge since its second commit and nothing was ever checked.

**Resolved.** A workflow that runs the actual suite: `npm ci`, `npm test`,
`npm run check:links`, then boots the server and crawls all 151 pages.

### L-11 — Secrets were committed, base64-encoded

`infrastructure/kubernetes/deployment.yaml` contains a `Secret` whose values are
base64 of `your-secret-key-here` and `your-ai-api-key-here`; `docker-compose.yml`
hardcodes `audit_password`; `eks-values.yaml` hardcodes
`postgresqlPostgresPassword: "audit-secure-password"`. The values are placeholders,
so nothing leaked — but committing a `Secret` manifest teaches the wrong habit, and
one real value later would be in history forever.

**Resolved.** The new manifests reference an externally managed secret and contain
no values. `.env.example` ships empty keys.

### L-12 — A database layer with no models, and a database with no users

`db.py` builds a SQLAlchemy engine, a session factory and `declarative_base()`, then
defines nothing on top of it. `get_db()` is never called. Meanwhile Compose runs
Postgres, Redis and a Celery worker for a pipeline that stores results in a
dictionary. Four moving parts, zero of them load-bearing.

**Resolved.** One process, one file for storage, no external services required.

### L-13 — `datetime.utcnow()` and naive timestamps

`models.py` defaults `captured_at` and `processed_at` to `datetime.utcnow()`, which
is deprecated in Python 3.12 and produces naive datetimes. For an audit record,
timestamps without a timezone are a defect, not a style choice.

**Resolved.** All timestamps are ISO 8601 UTC strings, written server-side.

---

## Low

### L-14 — Two frontends, no connection

The repository contained a Next.js demo and no static site, while the content that
actually exists (151 pages, markdown twins, sitemaps, `llms.txt`) lived elsewhere.
`README.md` claimed `llms.txt`, `llms-full.txt`, a sitemap and a knowledge API; none
of those files were in the repository.

**Resolved.** The 151 pages are now in `frontend/` and are what the server serves.

### L-15 — Wrong brand in a response header

`res.setHeader('X-Generated-By', 'AuditCompliance.ai')` — the product is
`auditcompliance.cloud`.

**Resolved by removal.**

---

## What was worth keeping

Credit where it is due, and these ideas survive in the replacement:

- **Constrained output schemas.** `AIComplianceAuditResult` fixes the violation
  types and severities as literals so a model cannot invent a category. The
  replacement applies the same discipline with Zod: an enum in the schema, a CHECK
  constraint in the database.
- **The zero-retention intent.** Hash the artefact, keep the hash, drop the text.
  The implementation leaked, but the design is right and is what the Evidence Vault
  should do properly.
- **The evidence chain.** Regulation → Framework → Requirement → Control →
  Implementation → Test → Evidence → Finding → Remediation → Verification → Audit
  is the correct model. The replacement implements the middle of it (frameworks,
  controls, evidence, findings via status) and leaves the rest on the roadmap.
- **`SECURITY.md`.** Its disclosure principles are good, and the replacement keeps
  them, with the boundaries updated to describe what is now actually implemented.

---

## What replaced it

A single Node 20 process: Express 4, SQLite in WAL mode, eleven tables, 30 routes,
Zod validation, three rate-limit tiers, an append-only audit trail enforced by
database triggers, and a login-gated console. 44 end-to-end tests, and a crawl
proving all 151 pages are served byte-identical.

The full review of the content and the earlier JSON backend is in
[AUDIT-REVIEW.md](AUDIT-REVIEW.md).
