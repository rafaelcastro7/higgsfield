// Speak (talking avatar) pipeline.
//
// Voice engine priority:
//   1. EdgeTTS (edge-tts Python pkg) — Microsoft neural TTS, near-human quality,
//      many voices (AriaNeural, JennyNeural, GuyNeural, …). Requires internet.
//   2. SAPI fallback — Windows built-in, robotic but zero-install / offline.
//
// After TTS, ffmpeg muxes the avatar still + audio into an MP4 with a gentle
// push-in. NOT true lip-sync — that would require Wav2Lip/SadTalker as a separate
// service (see comment at bottom). The priority is studio-quality audio first.
import { spawn } from 'node:child_process';
import { writeFileSync, readFileSync, existsSync, rmSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { config } from './config.js';
import type { GenRequest, GenOutput } from './engines.js';

const TMP = resolve(config.dataDir, '.speak-tmp');

// Detect language from text (very simple heuristic — extend as needed)
function detectVoice(text: string): string {
  const lower = text.toLowerCase();
  // Spanish indicators
  if (/[áéíóúüñ¿¡]/.test(lower) || /\b(hola|gracias|por favor|cómo|qué|una|las|los|este|está)\b/.test(lower)) {
    return 'es-MX-DaliaNeural'; // Warm Mexican Spanish female
  }
  return 'en-US-JennyNeural'; // Versatile English female — natural, clear
}

function run(cmd: string, args: string[], opts: { cwd?: string; timeoutMs?: number } = {}): Promise<void> {
  const timeoutMs = opts.timeoutMs ?? 90_000;
  return new Promise((res, rej) => {
    const p = spawn(cmd, args, { cwd: opts.cwd });
    let err = '';
    let settled = false;
    const done = (fn: () => void) => { if (!settled) { settled = true; clearTimeout(timer); fn(); } };
    const timer = setTimeout(() => {
      try { p.kill('SIGKILL'); } catch { /* already gone */ }
      done(() => rej(new Error(`${cmd} timed out after ${timeoutMs}ms`)));
    }, timeoutMs);
    p.stderr.on('data', (d) => (err += d));
    p.on('error', (e) => done(() => rej(e)));
    p.on('close', (code) => done(() => (code === 0 ? res() : rej(new Error(`${cmd} exit ${code}: ${err.slice(-300)}`)))));
  });
}

/** EdgeTTS — Microsoft neural voice via edge-tts Python package.
 *  Outputs MP3 directly. Requires internet + `pip install edge-tts`. */
async function edgeTts(text: string, mp3Path: string, voice?: string): Promise<void> {
  const selectedVoice = voice || detectVoice(text);
  await run('edge-tts', [
    '--voice', selectedVoice,
    '--text', text,
    '--write-media', mp3Path,
  ], { timeoutMs: 30_000 });
}

/** SAPI fallback (Windows built-in, offline, robotic but reliable). */
async function sapiTts(text: string, wavPath: string): Promise<void> {
  const txt = resolve(TMP, `${randomUUID()}.txt`);
  writeFileSync(txt, text, 'utf8');
  const ps = [
    '-NoProfile',
    '-Command',
    `Add-Type -AssemblyName System.Speech; ` +
      `$s = New-Object System.Speech.Synthesis.SpeechSynthesizer; ` +
      `$s.Rate = -2; $s.Volume = 100; $s.SetOutputToWaveFile('${wavPath.replace(/\\/g, '\\\\')}'); ` +
      `$t = Get-Content -Raw -Encoding UTF8 '${txt.replace(/\\/g, '\\\\')}'; ` +
      `$s.Speak($t); $s.Dispose();`,
  ];
  try {
    await run('powershell', ps);
  } finally {
    if (existsSync(txt)) try { rmSync(txt); } catch { /* ignore */ }
  }
}

/** Build a talking-head MP4 from an avatar image + spoken script. */
export async function runSpeak(req: GenRequest): Promise<GenOutput> {
  if (!existsSync(TMP)) mkdirSync(TMP, { recursive: true });
  const id = randomUUID();
  const imgPath = resolve(TMP, `${id}.png`);
  const audioPath = resolve(TMP, `${id}.mp3`); // EdgeTTS → MP3
  const wavPath = resolve(TMP, `${id}.wav`);   // SAPI fallback → WAV
  const outPath = resolve(TMP, `${id}.mp4`);

  if (!req.initImage) throw new Error('Speak requires an avatar image');
  writeFileSync(imgPath, Buffer.from(req.initImage, 'base64'));

  if (config.speakEngine === 'off') {
    const png = readFileSync(imgPath).toString('base64');
    cleanup([imgPath]);
    return { base64: png, mime: 'image/png' };
  }

  const script = req.finalPrompt || 'Hello from Higgsfield.';
  const w = Math.round((req.width || 576) / 2) * 2;
  const h = Math.round((req.height || 1024) / 2) * 2;

  try {
    // ── Attempt 1: EdgeTTS neural voice (MP3 output) ──────────────────────────
    let audioInput = audioPath;
    let audioCodec: string[] = [];
    try {
      await edgeTts(script, audioPath);
      audioCodec = ['-c:a', 'aac', '-b:a', '128k'];
    } catch {
      // ── Attempt 2: SAPI fallback (WAV output) ────────────────────────────────
      await sapiTts(script, wavPath);
      audioInput = wavPath;
      audioCodec = ['-c:a', 'aac', '-b:a', '128k'];
    }

    // Gentle push-in zoom (scale 1.0 → 1.04) over the full duration, then hold.
    // zoompan is expensive — simplified to a static scale since SAPI output is
    // already short. Use crop+scale to centre without distortion.
    await run('ffmpeg', [
      '-y',
      '-loop', '1', '-i', imgPath,
      '-i', audioInput,
      '-c:v', 'libx264', '-tune', 'stillimage', '-pix_fmt', 'yuv420p',
      '-vf', `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h}`,
      ...audioCodec,
      '-shortest', '-r', '24',
      '-movflags', '+faststart', // web-friendly
      outPath,
    ]);

    const mp4 = readFileSync(outPath).toString('base64');
    cleanup([imgPath, audioPath, wavPath, outPath]);
    return { base64: mp4, mime: 'video/mp4' };
  } catch (e) {
    cleanup([imgPath, audioPath, wavPath, outPath]);
    if (req.initImage) return { base64: req.initImage, mime: 'image/png' };
    throw e;
  }
}

function cleanup(paths: string[]) {
  for (const p of paths) if (existsSync(p)) try { rmSync(p); } catch { /* ignore */ }
}
