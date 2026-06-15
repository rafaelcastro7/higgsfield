// Pluggable generation layer. Today: "local" (generation-stack gateway :7900) with a
// "placeholder" fallback (no GPU). Tomorrow on a stronger machine: point GATEWAY_URL at a
// beefier gateway (Wan/LTX/CogVideo) or add a cloud engine here — routes never change.
import { config, COSTS } from './config.js';
import { db, type Kind, type User } from './db.js';
import { saveMedia } from './media.js';
import { placeholderSvg } from './media.js';
import { saveText } from './media.js';
import { enhancePrompt } from './ollama.js';
import { runSpeak } from './speak.js';
import { randomUUID } from 'node:crypto';

export interface GenRequest {
  kind: Kind;
  finalPrompt: string;
  negative: string;
  width: number;
  height: number;
  initImage?: string;
}
export interface GenOutput {
  base64: string;
  mime: string;
}

export interface Engine {
  name: string;
  available(): Promise<boolean>;
  generate(req: GenRequest): Promise<GenOutput>;
}

/* ----------------------- LOCAL: generation-stack gateway ----------------------- */
async function gatewayHealthy(): Promise<boolean> {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 2500);
    const r = await fetch(`${config.gatewayUrl}/health`, { signal: ctrl.signal });
    clearTimeout(t);
    return r.ok;
  } catch {
    return false;
  }
}

async function gatewayJob(type: string, body: Record<string, unknown>): Promise<GenOutput> {
  const sub = await fetch(`${config.gatewayUrl}/v1/jobs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type, ...body }),
  });
  const { jobId } = (await sub.json()) as { jobId?: string; error?: string };
  if (!jobId) throw new Error('gateway did not queue job');

  const deadline = Date.now() + 9 * 60 * 1000;
  for (;;) {
    await new Promise((r) => setTimeout(r, 1800));
    const res = await fetch(`${config.gatewayUrl}/v1/jobs/${jobId}`);
    const j = (await res.json()) as {
      status: string;
      result?: { base64: string; mime: string };
      error?: string;
    };
    if (j.status === 'done' && j.result) return { base64: j.result.base64, mime: j.result.mime };
    if (j.status === 'error') throw new Error(j.error || 'gateway job error');
    if (Date.now() > deadline) throw new Error('gateway job timeout');
  }
}

const localEngine: Engine = {
  name: 'local-gateway',
  available: gatewayHealthy,
  async generate(req) {
    if (req.kind === 'speak') return runSpeak(req);
    if (req.kind === 'image') {
      return gatewayJob('image', {
        prompt: req.finalPrompt,
        negative: req.negative,
        w: req.width,
        h: req.height,
        engine: 'sdxl-turbo',
      });
    }
    // video
    if (req.initImage) {
      return gatewayJob('img2vid', {
        base64: req.initImage,
        prompt: req.finalPrompt,
        negative: req.negative,
        frames: 14,
        fps: 8,
      });
    }
    return gatewayJob('video', {
      prompt: req.finalPrompt,
      negative: req.negative,
      frames: 14,
      fps: 8,
      w: 512,
      h: 512,
    });
  },
};

/* --------------------------- PLACEHOLDER (no GPU) --------------------------- */
const placeholderEngine: Engine = {
  name: 'placeholder',
  available: async () => true,
  async generate(req) {
    // deterministic gradient — lets the whole app be demoed without ComfyUI running
    await new Promise((r) => setTimeout(r, 700));
    const svg = placeholderSvg(req.finalPrompt + req.kind, req.width, req.height, req.finalPrompt || req.kind);
    return { base64: Buffer.from(svg, 'utf8').toString('base64'), mime: 'image/svg+xml' };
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
  initImage?: string;
  enhance?: boolean;
}

export function createJob(user: User, p: GeneratePayload): { jobId: string } {
  const id = `bff_${Date.now().toString(36)}_${randomUUID().slice(0, 6)}`;
  jobs.set(id, { id, status: 'queued', kind: p.kind, ownerId: user.id, ts: Date.now() });
  // credits already validated by route; deduct now, refund on failure
  user.credits -= COSTS[p.kind] ?? 1;
  db.save();
  void runJob(id, user, p);
  // prune
  if (jobs.size > 200) {
    const old = [...jobs.values()].sort((a, b) => a.ts - b.ts).slice(0, jobs.size - 200);
    old.forEach((j) => jobs.delete(j.id));
  }
  return { jobId: id };
}

async function runJob(id: string, user: User, p: GeneratePayload) {
  const job = jobs.get(id);
  if (!job) return;
  job.status = 'running';
  try {
    const width = p.width || 768;
    const height = p.height || 768;

    let base = p.prompt || '';
    if (p.enhance && p.kind !== 'speak' && base) base = await enhancePrompt(base);
    const finalPrompt = [base, p.presetPrompt].filter(Boolean).join(', ').slice(0, 1200);

    const engine = pickEngine();
    const out = await engine.generate({
      kind: p.kind,
      finalPrompt: finalPrompt || p.prompt || p.model,
      negative: p.negative || '',
      width,
      height,
      initImage: p.initImage,
    });

    const saved = out.mime === 'image/svg+xml'
      ? saveText(Buffer.from(out.base64, 'base64').toString('utf8'), out.mime)
      : saveMedia(out.base64, out.mime);

    const asset = db.addAsset({
      id: `as_${Date.now().toString(36)}_${randomUUID().slice(0, 6)}`,
      ownerId: user.id,
      ownerName: user.name,
      kind: p.kind,
      prompt: (p.prompt || p.presetPrompt || '').slice(0, 400),
      model: p.model,
      preset: p.presetId,
      url: saved.url,
      width,
      height,
      likes: 0,
      likedBy: [],
      createdAt: Date.now(),
    });

    job.assetId = asset.id;
    job.status = 'done';
  } catch (e) {
    // refund on failure
    user.credits += COSTS[p.kind] ?? 1;
    db.save();
    job.error = (e as Error).message;
    job.status = 'error';
  }
}

export function getJob(id: string): Job | undefined {
  return jobs.get(id);
}
