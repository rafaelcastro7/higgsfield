import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
export const ROOT = resolve(__dirname, '..');

export const config = {
  port: Number(process.env.PORT || 8787),
  genEngine: (process.env.GEN_ENGINE || 'local') as 'local' | 'placeholder',
  gatewayUrl: process.env.GATEWAY_URL || 'http://localhost:7900',
  ollamaUrl: process.env.OLLAMA_URL || 'http://localhost:11434',
  ollamaModel: process.env.OLLAMA_MODEL || 'gemma4-fast:latest',
  ollamaCpuModel: process.env.OLLAMA_CPU_MODEL || 'qwen2.5:1.5b',
  speakEngine: (process.env.SPEAK_ENGINE || 'ffmpeg-sapi') as 'ffmpeg-sapi' | 'off',
  authSecret: process.env.AUTH_SECRET || 'dev-secret-higgsfield-clone',
  adminToken: process.env.ADMIN_TOKEN || 'dev-admin-higgsfield', // gate destructive admin ops
  dataDir: process.env.DATA_DIR || resolve(ROOT, 'data'),
  mediaDir: process.env.MEDIA_DIR || resolve(ROOT, 'data', 'media'),
  startingCredits: 50,
  // Resource limits — tune via env vars before starting the server
  maxConcurrentJobs: Number(process.env.MAX_CONCURRENT_JOBS || 1),
  gatewayFetchTimeoutMs: Number(process.env.GATEWAY_FETCH_TIMEOUT_MS || 30_000),
  gatewayJobTimeoutMs: Number(process.env.GATEWAY_JOB_TIMEOUT_MS || 4 * 60_000),
};

export const COSTS: Record<'image'|'video'|'speak'|'music'|'edit'|'threed'|'vision'|'enhance'|'faceswap', number> = {
  image: 1, video: 8, speak: 3, music: 3, edit: 2, threed: 10, vision: 1, enhance: 1, faceswap: 2,
};

// Per-kind GPU budget (ms). When the gateway can't finish a kind in time the
// engine falls back to a placeholder, so the UI never hangs forever. Light
// kinds fail fast; heavy kinds (video/3D) get a longer — but still bounded —
// window before falling back.
// Measured on a GTX 1070 (8 GB): SDXL-Turbo at the UI's default 768×960 takes
// ~137 s, so image/edit need a 180 s budget to finish as a real PNG rather than
// falling back to a placeholder. Tune down on faster GPUs via env vars.
export const KIND_TIMEOUT_MS: Record<'image'|'video'|'speak'|'music'|'edit'|'threed'|'vision'|'enhance'|'faceswap', number> = {
  image:   Number(process.env.TIMEOUT_IMAGE_MS   || 600_000), // RealVisXL cold-load ~7-8 min on Pascal (2×4 min attempts)
  edit:    Number(process.env.TIMEOUT_EDIT_MS    || 600_000),
  vision:  Number(process.env.TIMEOUT_VISION_MS  || 180_000), // LLaVA cold-load on Pascal ~88s
  speak:   Number(process.env.TIMEOUT_SPEAK_MS   || 120_000),
  music:   Number(process.env.TIMEOUT_MUSIC_MS   || 200_000), // Stable Audio cold-load ~127s on Pascal
  // Video/3D on an 8 GB card include a cold model swap (evict SDXL ~6.4 GB,
  // load AnimateDiff ~6.8 GB from disk) on first use, so allow up to 7 min
  // before falling back to a placeholder.
  threed:    Number(process.env.TIMEOUT_THREED_MS    || 420_000),
  video:     Number(process.env.TIMEOUT_VIDEO_MS     || 600_000), // Veo3 style generation takes longer
  enhance:   Number(process.env.TIMEOUT_ENHANCE_MS   || 180_000), // ESRGAN 4x on Pascal ~60-90s
  faceswap:  Number(process.env.TIMEOUT_FACESWAP_MS  || 300_000), // ReActor face swap on Pascal ~2-4 min
};
