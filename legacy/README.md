# Legacy — superseded stack, kept for reference

This folder holds the previous attempt: a FastAPI backend, a Next.js demo
frontend, and Kubernetes/Docker infrastructure built around Postgres, Redis and
Celery. It has been moved here rather than deleted, so nothing is lost and you can
read it side by side with the replacement.

**It is not wired into anything.** The build, the CI workflow, the Dockerfile, the
Compose file and the running application all use the Node/Express/SQLite stack at
the repository root. Nothing in this folder is executed.

```
legacy/
  backend-python/      FastAPI app: ingest API, classifier, Celery tasks, mock DB
  frontend-next/       Next.js 14 demo: landing page, ViolationCard, fake-audit route
  infrastructure-old/  Compose (Postgres + Redis + Celery + nginx), Kubernetes, EKS values
  ci/                  the previous GitHub Actions workflow
```

Why it was replaced, with file-level detail, is in
[../docs/AUDIT-REVIEW-LEGACY-STACK.md](../docs/AUDIT-REVIEW-LEGACY-STACK.md).
The short version: the API accepted anonymous writes, stored everything in a
process-local dictionary, returned `202 scanned: true` before any scan ran, and
the frontend shipped an endpoint that generated a compliance score from simulated
findings.

Two things from here are worth keeping in mind if you ever revive parts of it:

- The zero-retention *intent* in `backend-python/app/api/ingest.py` (hash the
  payload, keep the hash, drop the text) is a good design; it was the storage and
  the auth that were missing.
- The framework/requirement chain in `ROADMAP.md` came from this attempt and is
  still the right data model to grow into.

Delete this folder whenever you are comfortable. It also remains in git history
at commit `2227837`.
