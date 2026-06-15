import { config } from './config.js';

const SYSTEM =
  'You are a prompt engineer for an AI image/video generator. Rewrite the user idea into ONE vivid, ' +
  'concrete visual prompt: subject, composition, lighting, lens, mood. No preamble, no quotes, no lists. ' +
  'Keep it under 60 words. Output only the prompt.';

/**
 * Enhance a raw user prompt via local Ollama. Falls back to the original prompt
 * if Ollama is unavailable — generation must never block on the LLM.
 */
export async function enhancePrompt(raw: string): Promise<string> {
  if (!raw.trim()) return raw;
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 12000);
    const res = await fetch(`${config.ollamaUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: ctrl.signal,
      body: JSON.stringify({
        model: config.ollamaModel,
        stream: false,
        keep_alive: 120,
        options: { temperature: 0.7, num_ctx: 2048 },
        messages: [
          { role: 'system', content: SYSTEM },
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
