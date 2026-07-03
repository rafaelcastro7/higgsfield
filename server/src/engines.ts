// Pluggable generation layer. Today: "local" (generation-stack gateway :7900) with a
// "placeholder" fallback (no GPU). Tomorrow on a stronger machine: point GATEWAY_URL at a
// beefier gateway (Wan/LTX/CogVideo) or add a cloud engine here — routes never change.
import { config, COSTS, KIND_TIMEOUT_MS } from './config.js';
import { db, type Kind, type User } from './db.js';
import { saveMedia, saveText, saveManifest } from './media.js';
import { resolveModel } from './router.js';
import { placeholderSvg, placeholderWaveform, placeholder3D, placeholderVision } from './media.js';
import { enhancePrompt } from './ollama.js';
import { runSpeak } from './speak.js';
import { randomUUID } from 'node:crypto';
import { cpus, setPriority, constants } from 'node:os';

try {
  // EXTREME LOCAL OPTIMIZATION: Downgrade BFF CPU priority so ComfyUI/GPU tasks 
  // don't get starved by Node.js event loop overhead when CPU hits 100%.
  setPriority(constants.priority.PRIORITY_BELOW_NORMAL);
  console.log('[optimization] BFF process priority downgraded (VRAM/CPU-aware mode)');
} catch {
  // Ignore if OS doesn't support it
}

// ── CPU usage monitor ────────────────────────────────────────────────────────
// Measures real CPU utilisation (delta between samples) so the health endpoint
// can report live load. If usage exceeds CPU_HIGH_WATERMARK the next queued
// job is delayed until load drops — prevents the OS from becoming unresponsive.
const CPU_HIGH_WATERMARK = Number(process.env.CPU_HIGH_WATERMARK ?? 0.80); // 80%

interface CpuSample { total: number; idle: number }

function takeCpuSample(): CpuSample {
  let total = 0, idle = 0;
  for (const cpu of cpus()) {
    const t = Object.values(cpu.times).reduce((a, b) => a + b, 0);
    total += t; idle += cpu.times.idle;
  }
  return { total, idle };
}

let _prevSample = takeCpuSample();
let _cpuPct = 0; // 0-1, updated every 4 s

setInterval(() => {
  const curr = takeCpuSample();
  const dTot = curr.total - _prevSample.total;
  if (dTot > 0) _cpuPct = 1 - (curr.idle - _prevSample.idle) / dTot;
  _prevSample = curr;
  // Only the GPU 'local' engine throttles on CPU; placeholder generation is
  // trivially cheap and never waits, so don't claim it will.
  if (_cpuPct > CPU_HIGH_WATERMARK && config.genEngine === 'local') {
    console.warn(`[cpu] High load: ${Math.round(_cpuPct * 100)}%  (watermark=${Math.round(CPU_HIGH_WATERMARK * 100)}%) — next GPU job will wait`);
  }
}, 4_000).unref(); // .unref() so the interval doesn't prevent process exit in tests

export interface GenRequest {
  kind: Kind;
  finalPrompt: string;
  negative: string;
  width: number;
  height: number;
  initImage?: string;
  sourceImage?: string;
  seed?: number;
  /** Edit mode — only relevant when kind === 'edit'. */
  editMode?: 'img2img' | 'ipadapter' | 'controlnet-canny' | 'controlnet-depth' | 'controlnet-pose';
  /** Enhance mode — only relevant when kind === 'enhance'. */
  enhanceMode?: 'upscale-4x' | 'face-restore' | 'face-upscale';
}
export interface GenOutput {
  base64: string;
  mime: string;
  /** True only when produced by the local placeholder engine (not a real model).
   *  Set this rather than inferring from mime — real engines (e.g. the LLaVA
   *  vision card) also emit SVG, so mime is not a reliable placeholder signal. */
  isPlaceholder?: boolean;
}

export interface Engine {
  name: string;
  available(): Promise<boolean>;
  generate(req: GenRequest): Promise<GenOutput>;
}

// ── Generation semaphore ─────────────────────────────────────────────────────
// Prevents CPU/GPU storms from concurrent jobs hitting ComfyUI and Ollama
// simultaneously. MAX_CONCURRENT_JOBS=1 means one GPU job at a time.
// Placeholder mode allows more (pure SVG, trivial CPU cost).
class Semaphore {
  private capacity: number;
  private slots: number;
  private queue: Array<() => void> = [];
  constructor(n: number) { this.capacity = Math.max(1, n); this.slots = this.capacity; }
  acquire(): Promise<void> {
    if (this.slots > 0) { this.slots--; return Promise.resolve(); }
    return new Promise((res) => this.queue.push(res));
  }
  release(): void {
    const next = this.queue.shift();
    if (next) next(); else this.slots++;
  }
  get waiting(): number { return this.queue.length; }
  get running(): number { return this.capacity - this.slots; }
}

const genSemaphore = new Semaphore(
  config.genEngine === 'placeholder' ? 4 : config.maxConcurrentJobs
);

// Given a user-chosen aspect ratio (w × h), return HD video dimensions that
// preserve the ratio, fit within LTX-Video's sweet spot (~720p), and snap to
// 32px multiples (ComfyUI LTX nodes require 32‑aligned w/h).
// Minimum short side 576px ensures good detail; maximum long side 1280px
// keeps VRAM within Pascal/8GB budget (~6600 MB for LTX).
export function videoDimensions(arW: number, arH: number): { w: number; h: number } {
  const MAX_LONG = 1280;
  const MIN_SHORT = 576;
  let w = Math.max(arW, 1);
  let h = Math.max(arH, 1);
  // Scale up so the short side is at least MIN_SHORT
  const short = w <= h ? w : h;
  if (short < MIN_SHORT) {
    const scale = MIN_SHORT / short;
    w = Math.round(w * scale);
    h = Math.round(h * scale);
  }
  // Clamp long side to MAX_LONG
  const long = w >= h ? w : h;
  if (long > MAX_LONG) {
    const scale = MAX_LONG / long;
    w = Math.round(w * scale);
    h = Math.round(h * scale);
  }
  // Snap to 32px (LTX requirement)
  w = Math.round(w / 32) * 32;
  h = Math.round(h / 32) * 32;
  return { w: Math.max(256, w), h: Math.max(256, h) };
}

export function isGpuBusy(): boolean {
  return genSemaphore.running > 0;
}

// ── Timeout-aware fetch ──────────────────────────────────────────────────────
async function tFetch(url: string, opts: RequestInit = {}, ms = config.gatewayFetchTimeoutMs): Promise<Response> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...opts, signal: ctrl.signal });
  } finally {
    clearTimeout(t);
  }
}

/* ----------------------- LOCAL: generation-stack gateway ----------------------- */
async function gatewayHealthy(): Promise<boolean> {
  try {
    const r = await tFetch(`${config.gatewayUrl}/health`, {}, 2500);
    return r.ok;
  } catch {
    return false;
  }
}

async function gatewayJob(type: string, body: Record<string, unknown>, timeoutMs = config.gatewayJobTimeoutMs): Promise<GenOutput> {
  const deadline = Date.now() + timeoutMs;
  // Bound the submission POST by the per-kind budget too (don't overrun it).
  const sub = await tFetch(`${config.gatewayUrl}/v1/jobs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type, ...body }),
  }, Math.min(config.gatewayFetchTimeoutMs, timeoutMs));
  const { jobId } = (await sub.json()) as { jobId?: string; error?: string };
  if (!jobId) throw new Error('gateway did not queue job');

  for (;;) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) throw new Error('gateway job timeout');
    await new Promise((r) => setTimeout(r, Math.min(1800, remaining)));

    // Transient blips (5xx, dropped conn, non-JSON) are non-fatal until the
    // hard deadline — only an explicit gateway 'error' status aborts the job.
    let j: { status: string; result?: { base64: string; mime: string }; error?: string };
    try {
      const budget = deadline - Date.now();
      if (budget <= 0) throw new Error('gateway job timeout');
      const res = await tFetch(`${config.gatewayUrl}/v1/jobs/${jobId}`, {}, Math.min(config.gatewayFetchTimeoutMs, budget));
      if (!res.ok) continue;
      j = (await res.json()) as typeof j;
    } catch (e) {
      if ((e as Error).message === 'gateway job timeout') throw e;
      continue; // transient — retry next tick
    }
    if (j.status === 'done' && j.result) return { base64: j.result.base64, mime: j.result.mime };
    if (j.status === 'error') throw new Error(j.error || 'gateway job error');
  }
}

const localEngine: Engine = {
  name: 'local-gateway',
  available: gatewayHealthy,
  async generate(req) {
    if (req.kind === 'speak') return runSpeak(req);

    // Per-kind GPU budget; heavy kinds fall back to placeholder after this.
    const t = KIND_TIMEOUT_MS[req.kind];

    if (req.kind === 'music') {
      // Real music via Stable Audio Open (gateway). Falls back to waveform art.
      return gatewayJob('music', {
        prompt: req.finalPrompt,
        negative: req.negative,
        seconds: 12,
      }, t).catch(() => placeholderEngine.generate(req));
    }

    if (req.kind === 'threed') {
      // Real TripoSR mesh. The gateway 'mesh' job does text->image->mesh, so it
      // works with OR without an uploaded image (the old 'triposg' type never
      // existed and text-to-3D always fell back to a placeholder).
      return gatewayJob('mesh', { prompt: req.finalPrompt, base64: req.initImage, format: 'glb' }, t)
        .catch(() => placeholderEngine.generate(req));
    }

    if (req.kind === 'vision') {
      return gatewayJob('vlm', { base64: req.initImage, prompt: req.finalPrompt }, t)
        .catch(() => placeholderEngine.generate(req));
    }

    if (req.kind === 'edit') {
      if (req.initImage) {
        // IP-Adapter: subject/style transfer from reference image (SD1.5 base)
        if (req.editMode === 'ipadapter') {
          return gatewayJob('ipadapter', {
            base64: req.initImage,
            prompt: req.finalPrompt,
            negative: req.negative,
            weight: 0.8,
          }, t).catch(() => placeholderEngine.generate(req));
        }

        // ControlNet: structural guidance (canny / depth / pose), SD1.5 base
        if (req.editMode === 'controlnet-canny' || req.editMode === 'controlnet-depth' || req.editMode === 'controlnet-pose') {
          const mode = req.editMode.replace('controlnet-', '') as 'canny' | 'depth' | 'pose';
          return gatewayJob('controlnet', {
            base64: req.initImage,
            prompt: req.finalPrompt,
            negative: req.negative,
            strength: 0.8,
            mode,
          }, t).catch(() => placeholderEngine.generate(req));
        }

        // Default img2img: RealVisXL variations → SD1.5 fallback
        return gatewayJob('variations', {
          base64: req.initImage,
          prompt: req.finalPrompt,
          negative: req.negative,
          denoise: 0.6,
          seed: req.seed,
          engine: 'realvis-xl',
        }, t).catch(() => gatewayJob('variations', {
          base64: req.initImage,
          prompt: req.finalPrompt,
          negative: req.negative,
          denoise: 0.6,
          seed: req.seed,
        }, t)).catch(() => placeholderEngine.generate(req));
      }
      // No image → fresh quality generation
      return gatewayJob('image', {
        prompt: req.finalPrompt,
        negative: req.negative,
        w: req.width,
        h: req.height,
        seed: req.seed,
        engine: 'realvis-xl',
      }, t).catch(() => placeholderEngine.generate(req));
    }

    if (req.kind === 'enhance') {
      // Enhance: 4x upscale (always available) + optional face restore (needs codeformer.pth).
      // Falls back to placeholder only if upscale itself fails (model not installed).
      if (!req.initImage) return placeholderEngine.generate(req);
      const mode = req.enhanceMode ?? 'upscale-4x';
      return gatewayJob('enhance', {
        base64: req.initImage,
        mode,
        fidelity: 0.5,
      }, t).catch(() => placeholderEngine.generate(req));
    }

    if (req.kind === 'faceswap') {
      // ReActor face swap: source face → target image, both uploaded.
      if (!req.initImage || !req.sourceImage) return placeholderEngine.generate(req);
      return gatewayJob('faceswap', {
        target_base64: req.initImage,
        source_base64: req.sourceImage,
      }, t).catch(() => placeholderEngine.generate(req));
    }

    if (req.kind === 'image') {
      // Quality model (RealVisXL) with fast SDXL-Turbo as a fallback if it fails.
      return gatewayJob('image', {
        prompt: req.finalPrompt,
        negative: req.negative,
        w: req.width,
        h: req.height,
        seed: req.seed,
        engine: 'realvis-xl',
      }, t).catch(() => gatewayJob('image', {
        prompt: req.finalPrompt,
        negative: req.negative,
        w: req.width,
        h: req.height,
        seed: req.seed,
        engine: 'sdxl-turbo',
      }, t)).catch(() => placeholderEngine.generate(req));
    }

    // video
    // LTX-Video quality negative — drastically suppresses common AI artifacts.
    const ltxNeg = [
      req.negative,
      'low quality, worst quality, deformed, distorted, disfigured, motion smear, motion artifacts, fused characters, bad anatomy, weird body, ugly, artifacts, flickering, blur, noise, haze, jitter, watermark, text, cartoon, cgi, flat, poor lighting, unnatural movement, static, lifeless',
    ].filter(Boolean).join(', ');

    // Compute HD dimensions that respect the user's chosen aspect ratio.
    // Previously these were hardcoded to 1280×720 (16:9), ignoring whatever
    // the frontend sent — which broke portrait/vertical video (9:16).
    const { w: vw, h: vh } = videoDimensions(req.width || 576, req.height || 1024);

    if (req.initImage) {
      // img2vid uses AnimateDiff (SD1.5 motion module) — good for short clips
      // but can't handle 97 frames on Pascal/8GB. 25 frames at 12 fps gives
      // ~2 seconds of smooth motion without OOM.
      return gatewayJob('img2vid', {
        base64: req.initImage,
        prompt: req.finalPrompt,
        negative: ltxNeg,
        frames: 25,
        fps: 12,
        w: vw,
        h: vh,
        seed: req.seed,
      }, t).catch(() => placeholderEngine.generate(req));
    }
    // txt2vid: LTX-Video 0.9.6 distilled at HD resolution from user's ratio.
    // 121 frames ≈ 5 seconds at 24 fps — cinematic length for camera moves.
    return gatewayJob('video', {
      prompt: req.finalPrompt,
      negative: ltxNeg,
      frames: 121,
      fps: 24,
      w: vw,
      h: vh,
      seed: req.seed,
    }, t).catch(() => placeholderEngine.generate(req));
  },
};

/* --------------------------- PLACEHOLDER (no GPU) --------------------------- */
const placeholderEngine: Engine = {
  name: 'placeholder',
  available: async () => true,
  async generate(req) {
    await new Promise((r) => setTimeout(r, 700));
    let svg: string;
    if (req.kind === 'music') {
      svg = placeholderWaveform(req.finalPrompt + req.kind, req.width, req.height, req.finalPrompt || 'Music');
    } else if (req.kind === 'threed') {
      svg = placeholder3D(req.finalPrompt + req.kind, req.width, req.height, req.finalPrompt || '3D Model');
    } else if (req.kind === 'vision') {
      svg = placeholderVision(req.finalPrompt + req.kind, req.width, req.height);
    } else {
      svg = placeholderSvg(req.finalPrompt + req.kind, req.width, req.height, req.finalPrompt || req.kind);
    }
    return { base64: Buffer.from(svg, 'utf8').toString('base64'), mime: 'image/svg+xml', isPlaceholder: true };
  },
};

export function pickEngine(): Engine {
  return config.genEngine === 'placeholder' ? placeholderEngine : localEngine;
}

/* ------------------------------- JOB MANAGER ------------------------------- */
interface Job {
  id: string;
  status: 'queued' | 'running' | 'done' | 'error';
  kind: Kind;
  ownerId: string;
  assetId?: string;
  error?: string;
  progress?: number;
  ts: number;
  queuePos?: number;
}
const jobs = new Map<string, Job>();

export interface GeneratePayload {
  kind: Kind;
  prompt: string;
  model: string;
  presetId?: string;
  presetPrompt?: string;
  negative?: string;
  width?: number;
  height?: number;
  seed?: number;
  initImage?: string;
  sourceImage?: string;
  enhance?: boolean;
  editMode?: 'img2img' | 'ipadapter' | 'controlnet-canny' | 'controlnet-depth' | 'controlnet-pose';
  enhanceMode?: 'upscale-4x' | 'face-restore' | 'face-upscale';
}

export function createJob(user: User, p: GeneratePayload): { jobId: string } {
  const id = `bff_${Date.now().toString(36)}_${randomUUID().slice(0, 6)}`;
  jobs.set(id, {
    id,
    status: 'queued',
    kind: p.kind,
    ownerId: user.id,
    ts: Date.now(),
    queuePos: genSemaphore.waiting,
  });

  // Local mode: no credit deduction
  db.save();

  void runJob(id, user, p);

  // Keep map bounded — prune oldest terminal jobs first
  if (jobs.size > 200) {
    const terminal = [...jobs.values()]
      .filter((j) => j.status === 'done' || j.status === 'error')
      .sort((a, b) => a.ts - b.ts);
    terminal.slice(0, Math.max(0, jobs.size - 150)).forEach((j) => jobs.delete(j.id));
  }

  return { jobId: id };
}

async function waitForHeadroom(): Promise<void> {
  // Skip CPU gating in placeholder mode — SVG generation costs almost nothing
  if (config.genEngine === 'placeholder') return;
  // Bounded wait: never hold a generation slot more than this while idling for
  // CPU to drop. If the host stays pinned we proceed anyway — a slow job beats a
  // permanently stuck queue (the per-kind gateway timeout still bounds the work).
  const deadline = Date.now() + 60_000;
  while (_cpuPct > CPU_HIGH_WATERMARK && Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 3_000));
  }
}

async function runJob(id: string, user: User, p: GeneratePayload) {
  const job = jobs.get(id);
  if (!job) return;

  // Event log — every step of the workflow is recorded into the asset manifest
  // so a run can be fully reconstructed (what prompt, which engine, how long).
  const t0 = Date.now();
  const events: Array<{ t: number; ms: number; event: string; detail?: string }> = [];
  const log = (event: string, detail?: string) =>
    events.push({ t: Date.now(), ms: Date.now() - t0, event, detail });

  log('queued', `kind=${p.kind} model=${p.model}`);

  // Acquire a generation slot. Everything after this lives in try/finally so the
  // slot is ALWAYS released — even if headroom-wait, prompt-enhance, or generate
  // throws — which prevents the semaphore from deadlocking the whole queue.
  await genSemaphore.acquire();
  log('slot-acquired', `cpu=${genStats().cpuPct}%`);
  try {
    await waitForHeadroom(); // pause (bounded) if CPU > watermark before GPU work
    job.status = 'running';
    job.queuePos = 0;

    const width = p.width || 768;
    const height = p.height || 768;
    // For enhance, the actual output dimensions depend on the mode.
    // ESRGAN 4x quadruples each axis; face-upscale also uses ESRGAN 4x.
    // face-restore keeps original dimensions (CodeFormer restores, does not upscale).
    const scale = (p.kind === 'enhance' && p.enhanceMode !== 'face-restore') ? 4 : 1;
    const outWidth = width * scale;
    const outHeight = height * scale;

    let base = p.prompt || '';
    const rawPrompt = base;
    if (p.enhance && p.kind !== 'speak' && base) {
      log('enhance-start', 'ollama');
      base = await enhancePrompt(base, p.kind);
      log('enhance-done', base === rawPrompt ? 'unchanged (fallback)' : 'enhanced');
    }
    const finalPrompt = [base, p.presetPrompt].filter(Boolean).join(', ').slice(0, 1200);

    // Router picks the optimal real backend for this kind (automated selection).
    const resolved = resolveModel(p.kind, p.model);
    const engine = pickEngine();
    log('generate-start', `engine=${engine.name} model=${resolved.model}`);
    const out = await engine.generate({
      kind: p.kind,
      finalPrompt: finalPrompt || p.prompt || p.model,
      negative: p.negative || '',
      width,
      height,
      seed: p.seed,
      initImage: p.initImage,
      sourceImage: p.sourceImage,
      editMode: p.editMode,
      enhanceMode: p.enhanceMode,
    });
    // A real placeholder result is flagged explicitly (real engines can also
    // emit SVG, e.g. the LLaVA vision card, so mime is not a reliable signal).
    const usedPlaceholder = out.isPlaceholder === true;
    const placeholderFallback = usedPlaceholder && engine.name !== 'placeholder';
    log('generate-done', `mime=${out.mime}${usedPlaceholder ? ' (placeholder)' : ''}`);

    const saved = out.mime === 'image/svg+xml'
      ? saveText(Buffer.from(out.base64, 'base64').toString('utf8'), out.mime)
      : saveMedia(out.base64, out.mime);
    log('media-saved', saved.url);

    const assetId = `as_${Date.now().toString(36)}_${randomUUID().slice(0, 6)}`;

    // Workflow manifest — the full, self-contained record of this generation.
    const manifest = {
      version: 1 as const,
      asset: { id: assetId, url: saved.url, kind: p.kind, width: outWidth, height: outHeight },
      request: {
        rawPrompt,
        finalPrompt,
        negative: p.negative || '',
        model: p.model,
        presetId: p.presetId,
        presetPrompt: p.presetPrompt,
        enhance: !!p.enhance,
        hasInitImage: !!p.initImage,
        requestedWidth: p.width,
        requestedHeight: p.height,
      },
      generation: {
        engine: engine.name,
        engineMode: config.genEngine,
        resolvedModel: resolved.model,
        routing: resolved.note,
        placeholderFallback,
        mime: out.mime,
        status: 'done' as const,
        startedAt: t0,
        completedAt: Date.now(),
        durationMs: Date.now() - t0,
      },
      owner: { id: user.id, name: user.name },
      events,
    };
    const savedManifest = saveManifest(assetId, manifest);

    const asset = db.addAsset({
      id: assetId,
      ownerId: user.id,
      ownerName: user.name,
      kind: p.kind,
      prompt: (p.prompt || p.presetPrompt || '').slice(0, 400),
      // Honest label: what actually produced this asset, not the cosmetic pick.
      // Music's placeholder is by-design (keep its label); other kinds falling
      // back to placeholder are flagged as a fallback.
      model: usedPlaceholder
        ? (resolved.engine === 'placeholder' ? resolved.model : 'Placeholder (fallback)')
        : resolved.model,
      preset: p.presetId,
      url: saved.url,
      width: outWidth,
      height: outHeight,
      likes: 0,
      likedBy: [],
      createdAt: Date.now(),
      manifestUrl: savedManifest.url,
    });

    job.assetId = asset.id;
    job.status = 'done';
    console.log(`[job] ${id} done — ${p.kind} "${(p.prompt || '').slice(0, 40)}" via ${engine.name} (${manifest.generation.durationMs}ms)`);
  } catch (e) {
    user.credits += COSTS[p.kind] ?? 1;
    db.save();
    job.error = (e as Error).message;
    job.status = 'error';
    log('error', job.error);
    // Persist a failure manifest too — useful for debugging what went wrong.
    try {
      const failId = `fail_${Date.now().toString(36)}_${randomUUID().slice(0, 6)}`;
      saveManifest(failId, {
        version: 1 as const,
        request: { rawPrompt: p.prompt, model: p.model, kind: p.kind, enhance: !!p.enhance },
        generation: { engineMode: config.genEngine, status: 'error', error: job.error, startedAt: t0, completedAt: Date.now(), durationMs: Date.now() - t0 },
        owner: { id: user.id, name: user.name },
        events,
      });
    } catch { /* best effort */ }
    console.warn(`[job] ${id} error — ${job.error}`);
  } finally {
    genSemaphore.release();
  }
}

export function getJob(id: string): Job | undefined {
  return jobs.get(id);
}

/** Current semaphore + CPU stats — exposed via health endpoint. */
export function genStats() {
  return {
    running: genSemaphore.running,
    queued: genSemaphore.waiting,
    maxConcurrent: config.maxConcurrentJobs,
    cpuPct: Math.round(_cpuPct * 100),
    cpuWatermark: Math.round(CPU_HIGH_WATERMARK * 100),
    cpuThrottled: _cpuPct > CPU_HIGH_WATERMARK,
  };
}
