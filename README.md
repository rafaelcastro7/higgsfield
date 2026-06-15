# Higgsfield (local clone)

A faithful, **functional** clone of [higgsfield.ai](https://higgsfield.ai) — landing, creation
studio (Soul image, cinematic video with motion presets, Speak talking avatars), community feed,
library, credits and auth — powered **entirely by local AI**:

- **Image / Video** → your existing `generation-stack` gateway (`:7900`) → ComfyUI (SDXL Turbo,
  SD 1.5, AnimateDiff, ControlNet, IPAdapter) with an 8GB-safe VRAM scheduler.
- **Prompt enhancement** → Ollama (`qwen2.5:7b`).
- **Speak** → Windows SAPI TTS + ffmpeg (talking-head). Pluggable to Wav2Lip/SadTalker later.

> Not affiliated with Higgsfield AI. Built as a study/clone on the user's own infrastructure.

## Architecture

```
web/      React 19 + Vite + TS + Tailwind  (UI :5173)
server/   Express + TS BFF                  (API :8787)  ── pluggable engine ─┐
                                                                              │
generation-stack/gateway  (:7900)  ── ComfyUI (:8188) + AnimateDiff + TripoSR ┘
Ollama    (:11434)
```

The **engine is pluggable** (`server/.env` → `GEN_ENGINE`):
- `local` (default) → talks to the generation-stack gateway. On a stronger GPU, point
  `GATEWAY_URL` at a beefier gateway (Wan/LTX/CogVideo) — no app changes.
- `placeholder` → deterministic gradient art, **no GPU needed** (great for UI demos).

## Quick start

### 0. One-time install
```powershell
cd web;    npm install
cd ../server; npm install
cp server/.env.example server/.env   # adjust if needed
```

### 1. Start the generation backend (optional but recommended)
```powershell
# ComfyUI
cd E:\Documents\PROYECTOS\AgencIA\generation-stack\ComfyUI
.\.venv\Scripts\python.exe main.py --lowvram --use-split-cross-attention --reserve-vram 0.5 --port 8188

# Gateway (new window)
cd E:\Documents\PROYECTOS\AgencIA\generation-stack\gateway
node server.mjs
```
> No GPU handy? Skip this and set `GEN_ENGINE=placeholder` in `server/.env`.

### 2. Start the clone
```powershell
cd server; npm run dev     # BFF on :8787
cd web;    npm run dev     # UI on :5173
```

Or just run **`./start-stack.ps1`** from the repo root to launch everything in separate windows.

Open http://localhost:5173 → sign up (50 free credits) → **Create**.

## Credit costs
| Kind  | Credits |
|-------|---------|
| Image | 1 |
| Video | 8 |
| Speak | 5 |

## Notes / honesty
- The real Higgsfield models (Soul, Sora 2, Veo 3, Kling…) are proprietary. Model names here are
  **catalog labels** mapped onto local open-source recipes (SDXL Turbo / SD1.5 / AnimateDiff).
- Local **video** on a GTX 1070 (8GB) is limited (AnimateDiff, short low-res clips). When you move
  to a stronger machine, swap the gateway workflow / `GATEWAY_URL` and quality scales up.
- `reference/` holds 51 captured screenshots + HTML of the real site used for UI fidelity.
