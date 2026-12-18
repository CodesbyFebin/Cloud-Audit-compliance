# AuditCompliance.cloud

Evidence-driven audit and compliance platform for AI agents, MCP servers and cloud
infrastructure. One evidence core mapped to SOC 2, ISO 27001, ISO 42001, HIPAA,
GDPR, DPDP and the EU AI Act.

Canonical domain: `https://www.auditcompliance.cloud`

This repository is the whole thing: the public site (151 pages), a real API, and
an authenticated operations console. One Node process serves all three.

```
frontend/            151 HTML pages + 149 markdown twins, sitemaps, llms.txt, assets, console
backend/
  server.js          entry point: migrate, listen, graceful shutdown
  app.js             express wiring (security, routes, static, errors)
  config.js          env parsing with fail-fast production checks
  db/                connection, migration runner, migrations/*.sql
  lib/               auth, audit trail, validation, errors, logging
  middleware/        security headers, rate limits, static + markdown negotiation
  routes/            health, collections, public, overview, admin
  services/          declarative entity registry + generic CRUD
tests/               44 end-to-end tests (node:test, no test framework)
scripts/             page crawl, link audit, title fixer, smoke test, screenshots
docs/                audit reviews
infrastructure/      Docker Compose, nginx, Kubernetes
legacy/              the superseded FastAPI + Next.js attempt, kept for reference
```

## Quick start

```bash
cp .env.example .env
node -e "console.log('ADMIN_TOKEN=' + require('crypto').randomBytes(32).toString('base64url'))"
# paste that into .env, set IP_HASH_SALT to any long random string, then:
npm install
npm run dev            # http://localhost:3000  ·  console at /console
```

There is no database to install. SQLite is created and migrated on first boot at
`backend/data/app.db`.

Verify it:

```bash
npm test               # 44 tests, spawns its own server and temporary database
npm run check:pages    # crawls all 151 pages over HTTP: byte-identity + markdown twins
npm run check:links    # offline audit: broken links, missing assets, sitemap drift
npm run build          # verifies the deployable files; there is nothing to compile
npm run smoke          # hits a running instance, including auth expectations
```

## Production truth

This repository runs a working single-workspace application. It does **not** yet
claim production-ready multi-tenant authentication, per-user RBAC,
tenant-isolated evidence storage with immutable versions, independent compliance
certification, or any audit opinion. Those remain release blockers, listed in
[ROADMAP.md](ROADMAP.md).

What is implemented and tested today:

- One shared admin token (constant-time compared, required for every read and
  write except two anonymous form posts), with the process refusing to start in
  production without one
- Append-only audit trail enforced by database triggers, covering writes,
  moderation, exports, settings changes and logins
- Per-collection validation, allow-listed sorting, pagination, CSV export
- Three rate-limit tiers, honeypot and link-count checks on public forms, IPs
  stored only as salted hashes
- 44 end-to-end tests, and a crawl proving all 151 pages are served byte-identical

## Release rule

No compliance, certification, integration, audit, customer, or security claim may
be represented as verified without supporting evidence. This rule is why the
previous "free audit" demo endpoint, which generated a compliance score from
simulated findings, was removed rather than wired up. See
[docs/AUDIT-REVIEW-LEGACY-STACK.md](docs/AUDIT-REVIEW-LEGACY-STACK.md).

## The site

The 151 pages are served byte-for-byte from disk. The lead and community forms
are attached at serve time by inserting one `<script>` tag before `</body>` on
twelve conversion pages, so no HTML file is edited. `WIDGET_INJECT=0` serves the
pages exactly as stored. Markdown twins are served when a client sends
`Accept: text/markdown`, and the 18 rules in `frontend/_redirects` are applied by
the server.

## Deployment

Single host (any VPS, including Hostinger):

```bash
cp .env.example .env      # ADMIN_TOKEN, IP_HASH_SALT, NODE_ENV=production
docker compose up -d --build
```

Kubernetes manifests and an nginx config are in `infrastructure/`. Static-only
hosts (Vercel, Netlify, Cloudflare Pages) can publish `frontend/` with the API
deployed separately, using `CORS_ORIGINS`.

### Hostinger (Node.js app)

There is no compilation step, so the build command only verifies that the files
are present. In hPanel, set:

| Setting | Value |
| --- | --- |
| Framework / runtime | Node.js 20, Express |
| Build command | `npm run build` |
| Start command | `npm start` (equivalently `node backend/server.js`) |
| Entry file | `backend/server.js` |
| Output directory | leave empty: the server serves `frontend/` itself |

Environment variables, all required in production:

```
NODE_ENV=production
ADMIN_TOKEN=<48+ random characters>
IP_HASH_SALT=<any long random string>
DB_PATH=/home/<user>/domains/auditcompliance.cloud/data/app.db
```

Generate the token with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Three things that matter on a shared host:

- **`DB_PATH` must point outside the release folder.** Hostinger recreates the
  build directory on deploy; a database inside it is lost on the next push. Point
  it at a directory that persists and is writable by the app user.
- **Do not set `HOST`.** With `ADMIN_TOKEN` present the server binds `0.0.0.0`;
  without one it binds `127.0.0.1` only, so a missing token makes the app
  unreachable instead of open. In production it refuses to start at all without a
  token.
- **Set `NODE_ENV=production`.** That is what enforces the token and salt
  requirements, enables HSTS and hides internal error details. Without
  `IP_HASH_SALT` the process refuses to start, because a fixed default salt makes
  the stored IP hashes reversible.

After the first deploy, check `/api/health` and then open `/console`.

Back up the database with `sqlite3 backend/data/app.db ".backup '/backup/app-$(date +%F).db'"`.
WAL mode is on, so copy with `.backup`, not `cp`.

## Legacy stack

`legacy/` holds the earlier FastAPI + Next.js attempt, moved rather than deleted
so nothing is lost. It is not wired into the build, the CI or the runtime. Delete
it once you are satisfied with the replacement; it also remains in git history.
