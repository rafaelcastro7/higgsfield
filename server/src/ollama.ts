import { config } from './config.js';
import { isGpuBusy } from './engines.js';

const SYSTEM_IMAGE =
  'You are a prompt engineer for an AI image generator. Rewrite the user idea into ONE vivid, ' +
  'concrete visual prompt: subject, composition, lighting, lens, mood. No preamble, no quotes, no lists. ' +
  'Keep it under 60 words. Output only the prompt.';

const SYSTEM_VIDEO =
  'You are a prompt engineer for a state-of-the-art cinematic AI video generator. Rewrite the user idea into ONE vivid, ' +
  'concrete prompt focusing on camera motion, cinematic lighting, ultra-realistic details, subject action, and mood. ' +
  'Use professional cinematography terms. No preamble, no quotes, no lists. Keep it under 80 words. Output only the prompt.';


/**
 * Enhance a raw user prompt via a VRAM-aware hybrid LLM router.
 * 1. Checks process.env.OPENROUTER_API_KEY. If present, calls cloud LLM first (timeout 2500ms).
 * 2. If offline, timeout, or no API key, falls back to local Ollama.
 * 3. Checks if GPU is busy (isGpuBusy()).
 *    - GPU Busy: routes to config.ollamaCpuModel, forces CPU threads & low predict.
 *    - GPU Free: routes to config.ollamaModel with short keep-alive (30s) to free VRAM for later generation.
 */
export async function enhancePrompt(raw: string, kind?: string): Promise<string> {
  if (!raw.trim()) return raw;

  // ── Step 1: Hybrid Cloud Router (Optional OpenRouter) ──────────────────────
  if (process.env.OPENROUTER_API_KEY) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 2500); // 2.5s strict timeout
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
        },
        signal: ctrl.signal,
        body: JSON.stringify({
          model: 'meta-llama/llama-3.1-8b-instruct:free',
          messages: [
            { role: 'system', content: kind === 'video' ? SYSTEM_VIDEO : SYSTEM_IMAGE },
            { role: 'user', content: raw },
          ],
        }),
      });
      clearTimeout(t);
      if (res.ok) {
        const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
        const out = data.choices?.[0]?.message?.content?.trim();
        if (out && out.length > 4) {
          return out.replace(/^["']|["']$/g, '');
        }
      }
    } catch {
      // Fail silently to local fallback
    }
  }

  // ── Step 2: Local VRAM-Aware Router ────────────────────────────────────────
  const busy = isGpuBusy();
  const model = busy ? config.ollamaCpuModel : config.ollamaModel;
  
  // CPU-friendly settings if GPU is busy rendering
  const options = busy 
    ? { temperature: 0.7, num_ctx: 2048, num_thread: 4, num_predict: 80 }
    : { temperature: 0.7, num_ctx: 2048 };

  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), busy ? 15000 : 12000); // slightly longer for CPU
    const res = await fetch(`${config.ollamaUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: ctrl.signal,
      body: JSON.stringify({
        model: model,
        stream: false,
        keep_alive: busy ? 0 : 30, // 30s keep-alive when using GPU model so it frees VRAM for later generation
        options: options,
        messages: [
          { role: 'system', content: kind === 'video' ? SYSTEM_VIDEO : SYSTEM_IMAGE },
          { role: 'user', content: raw },
        ],
      }),
    });
    clearTimeout(t);
    if (!res.ok) {
      // If the specific CPU/GPU model fails (e.g. not downloaded), try fallback to the other
      if (model !== config.ollamaModel) {
        return enhancePromptLocalFallback(raw, config.ollamaModel, kind);
      }
      return raw;
    }
    const data = (await res.json()) as { message?: { content?: string } };
    const out = data.message?.content?.trim();
    return out && out.length > 4 ? out.replace(/^["']|["']$/g, '') : raw;
  } catch {
    // If it timed out or errored on the CPU model, try the default model
    if (model !== config.ollamaModel) {
      return enhancePromptLocalFallback(raw, config.ollamaModel, kind);
    }
    return raw;
  }
}

/** Simple fallback helper when a specific model fails */
async function enhancePromptLocalFallback(raw: string, fallbackModel: string, kind?: string): Promise<string> {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 12000);
    const res = await fetch(`${config.ollamaUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: ctrl.signal,
      body: JSON.stringify({
        model: fallbackModel,
        stream: false,
        keep_alive: 30,
        options: { temperature: 0.7, num_ctx: 2048 },
        messages: [
          { role: 'system', content: kind === 'video' ? SYSTEM_VIDEO : SYSTEM_IMAGE },
          { role: 'user', content: raw },
        ],
      }),
    });
    clearTimeout(t);
    if (!res.ok) return raw;
    const data = (await res.json()) as { message?: { content?: string } };
    const out = data.message?.content?.trim();
    return out && out.length > 4 ? out.replace(/^["']|["']$/g, '') : raw;
  } catch {
    return raw;
  }
}
