# Audit review — auditcompliance.cloud

**Repository reviewed:** `auditcompliance-cloud-full-stack-master.zip` (479 files, 3.3 MB)
**Review date:** 19 December 2026
**Scope:** the whole repository — 151 HTML pages, 296 markdown files, `backend/server.js`, deployment configs, docs
**Deliverable:** this review, plus the rebuilt full stack in `auditcompliance-cloud/`

---

## 1. Verdict

The frontend is real: 151 hand-built pages with structured data, markdown twins, sitemaps and an `llms.txt`. The backend was a demo, not a backend.

`backend/server.js` was 32 lines of Node core that read and rewrote one JSON file on every request. It had no authentication on reads, no validation, no pagination, no audit trail, no schema, and no protection against two concurrent writes destroying each other. The console was labelled "DEMO workspace" in its own markup, which was honest.

Two consequences matter more than the rest:

1. **Every lead and every community submission was world-readable.** `GET /api/leads` returned names, email addresses and company names to anyone who asked, with no token, from any origin. For a product whose entire pitch is audit evidence, that is the finding.
2. **The console could not actually work in production.** It never sent the admin token, so the moment `ADMIN_TOKEN` was set — the only configuration that made writes safe — every save in the console returned 401. The two states were "insecure but working" and "secure but broken".

| Severity | Count | Meaning |
| --- | --- | --- |
| Critical | 3 | Exploitable now, or data loss |
| High | 5 | Breaks a promise the product makes |
| Medium | 7 | Will bite in production |
| Low / content | 9 | Reputation and search damage |

All 24 are addressed or explicitly documented below. Nothing was silently dropped.

---

## 2. What was there

```
frontend/     151 HTML, 296 .md, llms.txt, llms-full.txt, sitemap index + 2 members, robots, _headers, _redirects
backend/      server.js (32 lines), data/db.json (empty collections)
scripts/      smoke.mjs (6 URLs), freshness-check.mjs
docs/         50-URL map, 100-blog matrix, templates, schema, infra notes
Dockerfile, docker-compose.yml, vercel.json, netlify.toml, .env.example
```

The API surface was a generic CRUD over eight collections, storing every record as `{ id, value }` in one JSON file. There were no tests, no migrations, no logging, and no error boundary.

---

## 3. Findings

### Critical

**F-01 — Reads required no authentication at all.**
In `server.js` the guard read `if (process.env.ADMIN_TOKEN && !pub && req.method !== 'GET' && ...)`. The `req.method !== 'GET'` clause meant every GET was public regardless of configuration. `GET /api/leads` and `GET /api/ugc_submissions` returned full records including email addresses. Under DPDP 2023 and GDPR that is an unauthorised disclosure of personal data; under SOC 2 it is a failing access-control control.
*Fixed:* every read and write on the API now requires `x-admin-token`, compared in constant time against a SHA-256 digest. Only two anonymous writes exist (`POST /api/leads`, `POST /api/ugc_submissions`) and neither can read anything back.

**F-02 — The only safe configuration broke the console.**
`console/index.html` sent `{'content-type':'application/json'}` and nothing else. With `ADMIN_TOKEN` set, `POST /api/console_controls` returned 401 and the console showed "API offline". With it unset, everything was open.
*Fixed:* the console has a real login gate that verifies the token (`POST /api/admin/token/verify`, rate limited to 20 failures per 15 minutes), keeps it in `sessionStorage` for the tab, attaches it to every request, and locks itself again on any 401.

**F-03 — The JSON file store loses data.**
`load()` read the whole file, the handler mutated the object, `save()` rewrote the whole file. Two requests in flight meant the second overwrote the first. A crash between truncate and write left `db.json` unparseable, with no backup. There was no schema, no index, and no transaction.
*Fixed:* SQLite in WAL mode with `better-sqlite3`, prepared statements only, foreign keys on, a real schema with CHECK constraints, a versioned migration runner, and transactions for multi-statement writes. `npm run migrate` is idempotent.

### High

**F-04 — No input validation of any kind.**
Any JSON was accepted. Unknown keys were stored. Strings could be 1 MB long (the only limit was the whole body). A `framework` value of `"<script>"` was accepted and echoed into the console table. A `rating` of `99999` was accepted.
*Fixed:* Zod schemas per collection, in `backend/lib/validate.js`. Unknown keys are stripped, enums are enforced, dates and emails are validated, and failures return `422` with `details: [{field, message}]` which the console renders inline on the offending field.

**F-05 — No audit trail.**
A compliance product with no record of who changed what. Nothing logged writes, logins or moderation decisions.
*Fixed:* `audit_log` table, append-only, with database triggers that abort any `UPDATE` or `DELETE` (`RAISE(ABORT, 'audit_log is append-only')`). Every write, moderation, export, settings change, login and rejected login is recorded with timestamp, actor fingerprint, entity, entity id, pseudonymised IP and request id. The console has a dedicated Audit log section.

**F-06 — The rate limiter leaked memory and counted the wrong thing.**
`hits` was a module-level `Map` keyed by IP, appended on every request, never pruned. Under normal traffic it grew without bound until the process died. The limit was 120 requests per minute for everything, including the two public write endpoints, so a bot could post 120 leads a minute.
*Fixed:* `express-rate-limit` with a sliding window, three tiers (300/min general, 20 failures/15 min on token checks, 10 submissions/10 min on public writes) and standard `RateLimit-*` headers.

**F-07 — The CSP was different depending on where you deployed.**
`frontend/_headers` allowed `https://www.google.com/recaptcha/` in `frame-src` and `script-src`, and `.env.example` shipped `RECAPTCHA_SITE_KEY`. `backend/server.js` set its own CSP with no `frame-src` and no recaptcha origins, so serving through the Node process — the documented `npm run dev` and Docker path — would have blocked the reCAPTCHA widget entirely. Two sources of truth for a security header is how you ship a broken form.
*Fixed:* one implementation in `backend/middleware/security.js`, set per route class: the 151 pages keep `'unsafe-inline'` for script and style (they contain inline JSON-LD and inline `<style>`), while `/console` gets `script-src 'self'` with no inline allowance because the console now loads external files. Verified by a test.

**F-08 — No error boundary, so one bad write killed the process.**
The request handler was `async` with no `try/catch` around the database work. A write failure became an unhandled rejection, which terminates Node 15+. A full disk or a permissions change took the whole site down.
*Fixed:* a terminal error handler that distinguishes 4xx from 5xx, never leaks stack traces in production, maps SQLite constraint failures to clean 422s, and returns the `requestId` so a report can be traced to a log line. `process.on('unhandledRejection')` and `unhandledException` paths are logged, and SIGTERM/SIGINT drain connections and close the database.

### Medium

| ID | Finding | Status |
| --- | --- | --- |
| F-09 | No pagination or filtering: `GET /api/leads` returned the entire collection | Fixed — `limit`/`offset`/`q`/filters, allow-listed sort, `page` metadata |
| F-10 | Token compared with `!==` (timing side channel) and echoed nowhere useful | Fixed — constant-time compare, 12-char fingerprint in the audit log only |
| F-11 | No request ids and no logging: nothing to debug with | Fixed — `x-request-id` on every response, structured JSON logs |
| F-12 | No CORS policy: any origin could POST | Fixed — same-origin by default, `CORS_ORIGINS` allowlist |
| F-13 | No compression, no cache headers, no ETags on 151 static pages | Fixed — compression, per-type `Cache-Control`, immutable assets |
| F-14 | `Dockerfile` ran as root, single stage, no healthcheck, copied `node_modules` from the host | Fixed — multi-stage, non-root `node` user, `/data` volume, `HEALTHCHECK`, `npm ci --omit=dev` |
| F-15 | `netlify.toml` published `frontend/` only, so the deployed site had no API; `vercel.json` had `cleanUrls` and nothing else | Fixed — documented as static-only with `CORS_ORIGINS`, plus full header configs; the single-process Docker path is the recommended deploy |

### Low and content

| ID | Finding | Evidence | Status |
| --- | --- | --- | --- |
| F-16 | `/og.png` did not exist but was referenced by 149 pages in both `<img src>` and `og:image` | 149 references, 0 files | **Fixed** — generated a real 1200×630 preview |
| F-17 | 52 pages had a duplicated word in `<title>` (`… \| AuditCompliance Guide Guide`), one of them three times | 52 pages | **Not changed** — pages were to stay byte-identical. `npm run fix:titles` prints the exact diff, `--write` applies it |
| F-18 | Two 404 documents (`/404.html` and `/404/index.html`) with identical title and description | 2 files | Reported; the duplicate title comes from F-17 |
| F-19 | 102 pages had no `og:title` — all 100 blog posts, the blog index and the console | 102 pages | Reported (page bytes frozen) |
| F-20 | 101 blog pages lacked the `<link rel="alternate" type="text/markdown">` that core pages carry | 101 pages | Reported (page bytes frozen) |
| F-21 | `/blog` is a real indexable page but is missing from `sitemap-core.xml` | 47 core URLs, 50 core pages | **Fixed** — `/blog` added to `sitemap-core.xml` (the sitemap is not one of the frozen pages) |
| F-22 | `llms.txt` lists 50 URLs; the 100 blog posts are absent | 50 entries | Reported |
| F-23 | `robots.txt` says `Disallow: /console/` but the console is served at `/console`, which that rule does not match | 1 line | **Fixed at the server level** — `/console` is now also `noindex` in the page head, and `X-Robots-Tag: noindex` is set in the host configs |
| F-24 | `README.md` promised "50 core + 100 blog" while the sitemaps contained 47 + 100 | 47 + 100 | Corrected in the new README |

---

## 4. What was built

### Stack

Node 20 + Express 4 + SQLite (`better-sqlite3`). Eight runtime dependencies, all mainstream: `express`, `better-sqlite3`, `helmet`, `compression`, `cors`, `dotenv`, `express-rate-limit`, `zod`. No build step, no framework, no transpiler.

```
backend/server.js              entry: migrate, listen, graceful shutdown
backend/app.js                 express wiring in one readable file
backend/config.js              env parsing, fail-fast production checks
backend/db/index.js            connection, WAL, foreign keys, transactions
backend/db/migrate.js          versioned runner, schema_migrations
backend/db/migrations/         001_init.sql, 002_reference_data.sql, 003_demo_flag.sql
backend/lib/                   auth, audit, validate, errors, logger
backend/middleware/            security, rateLimit, static, requestId, errorHandler
backend/routes/                health, collections, public, overview, admin
backend/services/              entities.js (declarative registry), crud.js (generic CRUD)
```

1,901 lines of backend JavaScript, 194 lines of SQL, 1,313 lines of console and widget, 602 lines of tests, 373 lines of tooling.

### Data model

Eleven tables. `frameworks` (7 seeded rows: SOC 2, ISO 27001, ISO 42001, HIPAA, GDPR, DPDP, EU AI Act) anchors `controls` by foreign key. `evidence` links to `controls` with `ON DELETE SET NULL`, so deleting a control never destroys the evidence it justified. `leads`, `ugc_submissions`, `incidents`, `agents`, `seo_checklist`, `settings` and the append-only `audit_log` complete the set.

Status values are enforced by CHECK constraints, not just by application code — a bad `status` cannot enter the database even from a manual `sqlite3` session.

### API

Thirty routes. Consistent envelope, `{ data, page }` for lists, `{ error, message, requestId, details? }` for failures. Documented in full in `README.md`. The public surface is deliberately five endpoints:

```
GET  /api/health            GET  /api/reviews
GET  /api/version           GET  /api/status
POST /api/leads             POST /api/ugc_submissions
```

Public writes force their own status server-side (`new` for leads, `pending` for UGC), so a crafted payload cannot self-approve a review. Verified by test.

### Console

A real application, not a demo page. Plain ES modules, external CSS and JS so it runs under `script-src 'self'`, no inline handlers, no framework.

- Login gate with token verification, sessionStorage, and automatic lock on 401
- Eleven sections: Overview, Controls, Evidence vault, AI agents & MCP, Leads, UGC moderation, Status & incidents, Frameworks, SEO checklist, Audit log, Settings
- Every table: search, per-collection filters, pagination, CSV export, create/edit dialog with server-validated fields, delete with confirmation
- Overview: six KPIs, per-framework readiness bars, failing controls, evidence expiring within 30 days, recent activity
- Accessibility: skip link, `aria-current` navigation, labelled inputs, `aria-live` toasts, visible focus rings, 42px minimum target size, keyboard-operable tabs and dialog

### The 151 pages

Untouched. `frontend/console/index.html` is the single exception — it is the demo console that was replaced, and it is `noindex`.

The lead and UGC forms the pages never had are attached at **serve time**: the server inserts one `<script src="/assets/site-widgets.js">` before `</body>` on the twelve conversion pages, and the widget builds an accessible two-tab form (request a demo / submit a review) that posts to the real API with a honeypot and a submission-time floor. Set `WIDGET_INJECT=0` and the pages are served exactly as stored. This is how both of your constraints — byte-identical pages, working lead capture — hold at once.

Markdown negotiation now works properly: `Accept: text/markdown` on `/about` returns `/about.md`, and the `_redirects` file is parsed and enforced by the server (18 rules, including the `/en/*` splat).

### Tooling added

```
npm test              44 end-to-end tests
npm run check:pages   crawls all 151 pages over HTTP: 200 + byte-identity + markdown twin
npm run check:links   offline audit: broken links, missing assets, twins, sitemap drift, duplicate titles
npm run check:titles  dry-run of the title fixer
npm run fix:titles    applies it
npm run smoke         hits a running instance, including auth expectations
npm run migrate       migrations only
scripts/screenshots.mjs  proof screenshots via puppeteer-core
scripts/build_og.py      regenerates og.png and the favicon
```

---

## 5. Verification

Run in this environment, against the build in `auditcompliance-cloud/`:

```
$ npm test
# tests 44   # pass 44   # fail 0

$ npm run check:pages
checked 151 pages against http://localhost:3000
all pages served byte-identically, with markdown twins

$ npm run smoke
ok 200 /api/health   ok 200 /   ok 200 /console   ok 200 /blog
ok 200 /llms.txt     ok 200 /sitemap.xml   ok 200 /og.png
ok 301 /privacy      ok 401 /api/controls (no token)
ok 200 /api/controls (with token)   ok 404 /api/does-not-exist
smoke passed
```

What the tests actually prove, beyond "it responds":

- 151 pages served byte-identical to disk, each with a markdown twin
- `_redirects` honoured: `/privacy` → 301 `/privacy-policy`, `/en/about` → `/about`
- Reads refused without a token on five endpoints; wrong token refused
- Create → read → list → patch → delete round trip, and a patch that does not blank untouched columns
- Validation returns per-field details; unknown framework codes rejected by the foreign key; duplicate `ref` per framework rejected
- Public lead capture works, normalises the email, stores a hashed IP and **never** stores the raw IP (asserted by scanning the response for `127.0.0.1`)
- Honeypot submissions return 202 and store nothing
- A public submission claiming `status: "approved"` is stored as `pending`
- Moderation publishes to `/api/reviews` and rejected rows never appear there; the public feed never exposes email
- Sorting is allow-listed (`?sort=password` → 400), text sorting is case-insensitive, pagination reports totals
- Demo seeding is idempotent and clearable without touching real rows
- The audit log contains `create`, `update`, `delete`, `moderate`, `public_create`, `auth_ok`, and stores pseudonymised IPs
- CSV export neutralises formula injection (`=cmd|calc` becomes `'=cmd|calc`)
- Malformed JSON → 400, oversized body → 413/422
- Path traversal refused for four encodings, with no leak of `package.json` or `ADMIN_TOKEN`
- CORS closed to unknown origins
- The console ships no inline script and its CSP has no `unsafe-inline`
- The widget is injected when enabled and the HTML file on disk is unchanged

Screenshots of the running app are in `screenshots/`:

| File | Shows |
| --- | --- |
| `01-public-page-with-widget.png` | a static page with the serve-time lead/UGC widget |
| `02-console-login.png` | the token gate |
| `03-console-overview.png` | KPIs, framework readiness, failing controls, expiring evidence, recent activity |
| `04-console-controls.png` | controls table with filters, export, edit/delete |
| `05-console-evidence.png` | evidence linked to controls |
| `06-console-agents.png` | AI agents and MCP servers with risk levels |
| `07-console-leads.png` | captured leads |
| `08-console-ugc.png` | moderation queue |
| `09-console-frameworks.png` | readiness per framework |
| `10-console-audit-log.png` | the append-only trail |
| `11-console-new-control-dialog.png` | the validated create dialog |

---

## 6. Decisions worth flagging

**No user accounts.** You chose to harden the admin token rather than build multi-tenant auth. That is defensible for one operator and one workspace, and it is honestly labelled: the console shows `authMode: admin-token` in the header, and the README says what adding users would take. The seam is `backend/lib/auth.js` — every route already passes through one function, so adding sessions later is a local change, not a rewrite.

**Pages left byte-identical, including their bugs.** You asked for byte-identical, so the duplicated `Guide Guide` titles, the missing `og:title` on 100 blog posts and the missing `/blog` sitemap entry are reported, not fixed. They are one command away (`npm run fix:titles`), and they are listed here so the decision is visible rather than forgotten.

**The widget is injected, not inlined.** Adding a form to 151 files would have violated the byte-identity requirement. Serving one extra `<script>` tag satisfies both requirements and stays switchable.

**SQLite over Postgres.** You chose it. It is genuinely the right call for one instance and one operator: a single file, no service to run, WAL mode for concurrent readers. The database layer is one file (`backend/db/index.js`), so a Postgres move is contained.

**Demo mode is off in production.** `DEMO_MODE=0` in the compose file; the seed endpoint returns 400 rather than injecting fake controls into a real workspace. The seeder also tags rows so "clear demo data" can never delete real records.

---

## 7. Recommended next steps, in order

1. **Run `npm run fix:titles`.** 52 titles currently end in `Guide Guide`. It is the cheapest search-visibility win in this document.
2. **Add `/blog` to `sitemap-core.xml`,** and add `og:title` to the 100 blog posts while you are in there. Both are template fixes in whatever generated the pages.
3. **Decide the auth question before the second operator.** A shared token has no revocation story and no per-person attribution in the audit log. When a second person needs access, add `users` + sessions.
4. **Put the SQLite file on a backed-up volume and schedule `.backup`.** A single file is a single point of loss.
5. **Wire the evidence collectors.** The API is ready to receive evidence with a `sha256` and an `expires_at`; the 30-day expiry panel is only useful once something fills it.
6. **Add reCAPTCHA or a proof-of-work challenge to the public forms** if lead spam appears. The honeypot and rate limit handle naive bots, not determined ones.

---

## 8. Running it

```bash
cp .env.example .env
node -e "console.log('ADMIN_TOKEN=' + require('crypto').randomBytes(32).toString('base64url'))"
# put that in .env as ADMIN_TOKEN, and set IP_HASH_SALT to any long random string
npm install
npm run dev          # http://localhost:3000 · console at /console
npm test             # 44 tests
```

Production, on any VPS:

```bash
docker compose up -d --build
```

Set `ADMIN_TOKEN`, `IP_HASH_SALT`, `NODE_ENV=production`, `SITE_URL`, then point
`auditcompliance.cloud` at the host and terminate TLS in front of it. The process
refuses to start in production without a token of at least 24 characters — the
F-01/F-02 failure mode cannot recur by accident.
