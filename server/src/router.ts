// Model router — single source of truth for "which real backend runs each kind".
//
// The frontend catalog lists many aspirational models, but on THIS hardware only
// a subset actually runs. Rather than scatter hardcoded engine names through the
// generation code, the router resolves a (kind, requestedModel) pair to the best
// real engine + an honest label of what actually produced the asset. This keeps
// model selection automated and optimized, and makes the manifest truthful.
import type { Kind } from './db.js';

export interface ResolvedModel {
  /** Gateway engine/workflow key the BFF should request. */
  engine: string;
  /** Honest label of the model that really ran (recorded in the manifest). */
  model: string;
  /** One-line rationale, surfaced in the manifest for transparency. */
  note: string;
}

// Best locally-runnable backend per kind on a GTX 1070 / 8 GB (Pascal).
// Picked for "works + best quality/speed available", not aspirational.
const BEST_BY_KIND: Record<Kind, ResolvedModel> = {
  image:  { engine: 'realvis-xl', model: 'RealVisXL V5.0',                 note: 'photorealistic SDXL, 30 steps @ native bucket res (quality)' },
  edit:   { engine: 'realvis-xl', model: 'RealVisXL img2img',              note: 'real img2img that transforms the uploaded image (denoise 0.6)' },
  video:  { engine: 'ltxv',       model: 'LTX-Video 0.9.6 distilled',      note: 'only video DiT viable on Pascal (8 steps)' },
  threed: { engine: 'triposg',    model: 'TripoSG',                        note: 'image-to-3D mesh' },
  vision: { engine: 'vlm',        model: 'LLaVA (Ollama VLM)',             note: 'local vision-language analysis' },
  speak:   { engine: 'edge-tts',     model: 'EdgeTTS Neural + ffmpeg',     note: 'Microsoft neural TTS (en-US-JennyNeural / es-MX-DaliaNeural) with SAPI offline fallback' },
  music:   { engine: 'stable-audio', model: 'Stable Audio Open 1.0',       note: 'real text-to-music (~12 s clip)' },
  enhance: { engine: 'esrgan-4x',    model: 'Real-ESRGAN 4x',              note: 'GAN-based 4× upscale (default; actual mode set by enhanceMode field)' },
  faceswap:{ engine: 'reactor',      model: 'ReActor (insightface/inswapper)', note: 'face swap via ReActor ComfyUI node' },
};

/** Kinds that currently produce REAL media on this hardware (not placeholder). */
export const REAL_KINDS: Kind[] = ['image', 'edit', 'video', 'threed', 'vision', 'speak', 'music', 'enhance', 'faceswap'];

/**
 * Resolve the best engine for a kind. `requestedModel` is accepted for
 * transparency/telemetry but does NOT change the backend — the router always
 * picks the optimal real engine for the hardware ("Auto" behaviour).
 */
export function resolveModel(kind: Kind, requestedModel?: string): ResolvedModel {
  const best = BEST_BY_KIND[kind] ?? BEST_BY_KIND.image;
  // If the user explicitly picked a model, record it but keep the optimal engine.
  if (requestedModel && requestedModel !== 'auto' && requestedModel !== best.model) {
    return { ...best, note: `${best.note} (requested "${requestedModel}", routed to optimal backend)` };
  }
  return best;
}

/** Whether a given kind yields real (non-placeholder) media on this hardware. */
export function isRealKind(kind: Kind): boolean {
  return REAL_KINDS.includes(kind);
}
