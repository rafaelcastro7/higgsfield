import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
export const ROOT = resolve(__dirname, '..');

export const config = {
  port: Number(process.env.PORT || 8787),
  genEngine: (process.env.GEN_ENGINE || 'local') as 'local' | 'placeholder',
  gatewayUrl: process.env.GATEWAY_URL || 'http://localhost:7900',
  ollamaUrl: process.env.OLLAMA_URL || 'http://localhost:11434',
  ollamaModel: process.env.OLLAMA_MODEL || 'qwen2.5:7b',
  speakEngine: (process.env.SPEAK_ENGINE || 'ffmpeg-sapi') as 'ffmpeg-sapi' | 'off',
  authSecret: process.env.AUTH_SECRET || 'dev-secret-higgsfield-clone',
  dataDir: resolve(ROOT, 'data'),
  mediaDir: resolve(ROOT, 'data', 'media'),
  startingCredits: 50,
};

export const COSTS: Record<string, number> = { image: 1, video: 8, speak: 5 };
