# Agent Instructions

Read [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md) before making changes. It is the
single source of truth for architecture, commands, quality gates, E2E modes, and
deployment rules.

## Working Rules

- Preserve existing user work. Do not revert dirty files unless explicitly told.
- Use `rg`/`rg --files` for search when available.
- Keep repo changes focused and reviewable.
- Prefer deterministic tests with `GEN_ENGINE=placeholder`.
- Use live GPU/browser checks only when validating real generation behavior.
- Do not remove captured assets in `reference/` or root JPEG captures without
  explicit confirmation.

## Completion Bar

For broad changes, run:

```powershell
npm run ci
npm audit --audit-level=moderate
npm --prefix server audit --audit-level=moderate
npm --prefix web audit --audit-level=moderate
```

For browser-facing changes, also run visible or live E2E when appropriate:

```powershell
npm run e2e:headed
$env:E2E_LIVE='1'; npm run e2e:headed; Remove-Item Env:E2E_LIVE
```

If deployment is requested, verify that a git remote exists and that GitHub has
`VERCEL_TOKEN`, `VERCEL_ORG_ID`, and `VERCEL_PROJECT_ID` configured.
