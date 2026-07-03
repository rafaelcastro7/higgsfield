# Higgsfield Project Context

This is the canonical context for the Higgsfield local clone. Read this before
auditing, coding, testing, deploying, or handing the project to another agent.

## Mission

Higgsfield is a local-first creative studio clone with a React/Vite frontend,
Express BFF, local media persistence, optional GPU-backed generation, and a
placeholder engine for deterministic verification. The current priority is
quality: every change should preserve automated checks, browser E2E behavior,
and deploy readiness.

## Runtime Map

```text
web/      React 19, Vite, TypeScript, Tailwind, Zustand, React Router
server/   Express API, auth/credits/jobs/media, pluggable generation engines
api/      Vercel serverless bridge for /api and /media
e2e/      Playwright Chromium flows
tools/    Reference capture utilities
reference/ captured source-site material; do not delete casually
```

Default local ports:

- Web: `http://localhost:5175`
- API: `http://localhost:8787`
- Generation gateway: `http://localhost:7900`
- ComfyUI: `http://localhost:8188`
- Ollama: `http://localhost:11434`

## ⚠️ Hardware Limitations & Bottlenecks (GTX 1070 8GB)
- **HTTP 502 / CPU 100% Bottleneck**: When running the Adversarial Swarm (Ollama offloading to CPU/RAM) alongside ComfyUI, the CPU spikes to 100%. The BFF (`engines.ts`) detects this and trips the `watermark=80%` failsafe, blocking new rendering jobs and causing `HTTP 502` timeouts in the Vite UI.
- **Optimization Strategy**: 
  - The Swarm Orchestrator process must be downgraded to `BELOW_NORMAL_PRIORITY_CLASS` (0x00004000) at the OS level so the BFF and ComfyUI take precedence for CPU scheduling.
  - The Swarm interval has been increased to 30s to allow "breathing room" for video renders to queue successfully.

## Engine Modes

- `GEN_ENGINE=placeholder`: deterministic no-GPU generation. Use for CI, fast
  audits, and isolated E2E.
- `GEN_ENGINE=local`: real gateway-backed generation. Use for live GPU checks.
- `SPEAK_ENGINE=off`: disables local speech synthesis for deterministic tests.
- `SPEAK_ENGINE=ffmpeg-sapi`: Windows SAPI plus ffmpeg Speak pipeline.

Important E2E mode split:

- Isolated mode is the default: Playwright starts API and web on private ports,
  uses `.e2e-data/`, and verifies all studio kinds.
- Live mode uses an already-running stack on `localhost:5173` and API `PORT` or
  `8787`; enable with `E2E_LIVE=1`. Live checks focus on GPU-feasible flows.

## Required Commands

Install:

```powershell
npm install
npm --prefix server install
npm --prefix web install
npm run e2e:install
```

Run without GPU:

```powershell
./start-stack.ps1 -NoGpu
```

Run with local GPU stack:

```powershell
./start-stack.ps1
```

Full verification gate:

```powershell
npm run ci
```

Visible browser verification:

```powershell
npm run e2e:headed
```

Live stack browser verification:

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

## Quality Gate

A change is not considered complete until the relevant subset passes. For broad
repo work, run the full gate:

- Root TypeScript: `npm run typecheck`
- Server TypeScript: `npm --prefix server run typecheck`
- Server tests: `npm --prefix server test`
- Web TypeScript/lint: `npm --prefix web run lint`
- Web tests: `npm --prefix web test`
- Web production build: `npm --prefix web run build`
- Browser E2E: `npm run e2e` or `npm run e2e:headed`
- Audits: root, server, and web `npm audit --audit-level=moderate`

Known last-good audit result:

- `npm run ci` passed after the Playwright/CI hardening work.
- Root, server, and web dependency audits reported 0 vulnerabilities.
- `npm run e2e:headed` passed in visible Chromium.

Re-run these after changes instead of trusting this historical note.

## Deployment Contract

`.github/workflows/ci.yml` verifies pushes and PRs to `main` or `master`.
Production deployment runs only after verification succeeds and only when these
GitHub secrets exist:

- `VERCEL_TOKEN`
- `VERCEL_ORG_ID`
- `VERCEL_PROJECT_ID`

The local checkout currently has no git remote configured. Add a remote and push
to `main` or `master` to activate the workflow from this machine.

## Technical Debt Rules

- Do not revert unrelated dirty work. The repo may contain user-created changes
  and captured assets.
- Do not delete `reference/` or root JPEG captures unless the user explicitly
  confirms they are disposable.
- Keep generated runtime data ignored: `.e2e-data/`, `playwright-report/`,
  `test-results/`, `.playwright-mcp/`, `server/data/`, `dist/`, `.vite/`.
- Prefer ASCII in new docs/scripts unless a file already requires Unicode.
- Keep tests deterministic by default. Use the placeholder engine for CI.
- If a browser test flakes, inspect the trace/screenshot and fix the app or test
  contract; do not blindly increase timeouts.

## Agent Workflow

1. Read this file and [AGENTS.md](AGENTS.md).
2. Check `git status --short` before edits.
3. Inspect the relevant files before changing them.
4. Use small, intentional patches and preserve user changes.
5. Run the quality gate appropriate to the edit.
6. Report what was changed, what passed, and any remaining external blocker.

## Skills

The repo includes a project skill at `.codex/skills/higgsfield-project/SKILL.md`.
It exists to route future Codex sessions back to this context instead of
duplicating scattered instructions.

## Context Bridges

These files intentionally point back here instead of carrying independent rules:

- `AGENTS.md`
- `CLAUDE.md`
- `.github/copilot-instructions.md`
- `.codex/skills/higgsfield-project/SKILL.md`

If project instructions change, update this file first and keep the bridges
short.
