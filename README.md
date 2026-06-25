# Higgsfield Local Clone

Functional local clone of Higgsfield-style creation flows: landing, studio, Explore,
Library, auth, credits, and generated media. The app can run with a real local
generation stack or a deterministic placeholder engine for reliable tests.

This repo is not affiliated with Higgsfield AI. It is a study/clone that runs on
the user's own infrastructure.

## Source Of Truth

Start with [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md) for the unified project
context, quality gates, E2E commands, deployment rules, and agent instructions.
Agents should also read [AGENTS.md](AGENTS.md) before changing code.

## Architecture

```text
web/      React 19 + Vite + TypeScript + Tailwind   UI on :5173
server/   Express + TypeScript BFF                  API on :8787
api/      Vercel serverless entrypoint              /api and /media
e2e/      Playwright browser suite                  Chromium

Optional live generation:
generation-stack gateway :7900 -> ComfyUI :8188
Ollama :11434 for prompt enhancement
Windows SAPI + ffmpeg for Speak when enabled
```

The generation engine is selected with `GEN_ENGINE`:

- `local`: uses the generation-stack gateway.
- `placeholder`: creates deterministic local assets with no GPU; this is the
  default for CI and isolated E2E.

## Quick Start

Install dependencies:

```powershell
npm install
npm --prefix server install
npm --prefix web install
npm run e2e:install
```

Run the app without GPU:

```powershell
./start-stack.ps1 -NoGpu
```

Run the app with the local generation stack:

```powershell
./start-stack.ps1
```

Open `http://localhost:5173`.

## Verification

Full local verification:

```powershell
npm run ci
```

Visible real-browser E2E:

```powershell
npm run e2e:headed
```

E2E against an already-running dev stack:

```powershell
$env:E2E_LIVE='1'
npm run e2e:headed
Remove-Item Env:E2E_LIVE
```

Dependency audits:

```powershell
npm audit --audit-level=moderate
npm --prefix server audit --audit-level=moderate
npm --prefix web audit --audit-level=moderate
```

## Deployment

GitHub Actions runs typecheck, unit tests, web build, Playwright E2E, and audits.
Production deployment to Vercel is automatic on push to `main` or `master` when
these repository secrets are configured:

- `VERCEL_TOKEN`
- `VERCEL_ORG_ID`
- `VERCEL_PROJECT_ID`

No git remote is configured in this local checkout yet, so push/deploy cannot
start from this machine until a remote repository is added.
