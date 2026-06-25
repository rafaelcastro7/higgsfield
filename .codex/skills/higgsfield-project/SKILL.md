---
name: higgsfield-project
description: Use when working inside the Higgsfield local clone to load the unified project context, quality gates, E2E modes, deployment contract, and repo-specific safety rules before auditing, fixing, testing, or deploying.
---

# Higgsfield Project Skill

Use this skill when the task mentions Higgsfield, this repository, project audit,
E2E verification, deploy readiness, generated media, or local generation.

## Required Context

Before changing code, read these files from the repo root:

1. `PROJECT_CONTEXT.md`
2. `AGENTS.md`
3. `README.md`

Treat `PROJECT_CONTEXT.md` as the source of truth. If another document conflicts
with it, update the stale document instead of copying the conflict forward.

## Standard Workflow

1. Run `git status --short` and preserve unrelated dirty work.
2. Inspect the relevant source and tests before editing.
3. Prefer deterministic placeholder-mode validation.
4. Run `npm run ci` for broad changes.
5. Run root, server, and web `npm audit --audit-level=moderate` after dependency
   changes or audit work.
6. Use `npm run e2e:headed` for visible browser checks.
7. Use `E2E_LIVE=1` only when the local stack is already running and live GPU
   behavior must be checked.

## Do Not

- Do not delete `reference/` or root JPEG captures without explicit permission.
- Do not revert unrelated user work.
- Do not make CI depend on a GPU or external local services.
- Do not mark deployment complete unless a remote exists and the Vercel secrets
  are configured in GitHub.
