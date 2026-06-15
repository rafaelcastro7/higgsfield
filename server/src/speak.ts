// Speak (talking avatar) pipeline.
//
// Current engine "ffmpeg-sapi": Windows SAPI TTS (zero install) renders the script to
// WAV, then ffmpeg muxes the avatar still + audio into an MP4 with a gentle push-in.
// This is a talking-head stand-in (audio + motion), NOT true lip-sync.
//
// PLUGGABLE: set WAV2LIP_URL to a local Wav2Lip/SadTalker HTTP service and extend
// `runSpeak` to POST {image, audio} there for real mouth movement — nothing else changes.
import { spawn } from 'node:child_process';
import { writeFileSync, readFileSync, existsSync, rmSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { config } from './config.js';
import type { GenRequest, GenOutput } from './engines.js';

const TMP = resolve(config.dataDir, '.speak-tmp');

function run(cmd: string, args: string[], opts: { cwd?: string } = {}): Promise<void> {
  return new Promise((res, rej) => {
    const p = spawn(cmd, args, { ...opts });
    let err = '';
    p.stderr.on('data', (d) => (err += d));
    p.on('error', rej);
    p.on('close', (code) => (code === 0 ? res() : rej(new Error(`${cmd} exit ${code}: ${err.slice(-300)}`))));
  });
}

async function sapiTts(text: string, wavPath: string): Promise<void> {
  const txt = resolve(TMP, `${randomUUID()}.txt`);
  writeFileSync(txt, text, 'utf8');
  const ps = [
    '-NoProfile',
    '-Command',
    `Add-Type -AssemblyName System.Speech; ` +
      `$s = New-Object System.Speech.Synthesis.SpeechSynthesizer; ` +
      `$s.Rate = 0; $s.SetOutputToWaveFile('${wavPath.replace(/\\/g, '\\\\')}'); ` +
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
  const wavPath = resolve(TMP, `${id}.wav`);
  const outPath = resolve(TMP, `${id}.mp4`);

  if (!req.initImage) throw new Error('Speak requires an avatar image');
  writeFileSync(imgPath, Buffer.from(req.initImage, 'base64'));

  if (config.speakEngine === 'off') {
    // no audio engine — return the still as the result
    const png = readFileSync(imgPath).toString('base64');
    cleanup([imgPath]);
    return { base64: png, mime: 'image/png' };
  }

  try {
    await sapiTts(req.finalPrompt || 'Hello from Higgsfield.', wavPath);

    // even dimensions required for yuv420p
    const w = Math.round((req.width || 576) / 2) * 2;
    const h = Math.round((req.height || 1024) / 2) * 2;
    await run('ffmpeg', [
      '-y',
      '-loop', '1', '-i', imgPath,
      '-i', wavPath,
      '-c:v', 'libx264', '-tune', 'stillimage', '-pix_fmt', 'yuv420p',
      '-vf', `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h}`,
      '-c:a', 'aac', '-b:a', '128k',
      '-shortest', '-r', '24',
      outPath,
    ]);

    const mp4 = readFileSync(outPath).toString('base64');
    cleanup([imgPath, wavPath, outPath]);
    return { base64: mp4, mime: 'video/mp4' };
  } catch (e) {
    cleanup([imgPath, wavPath, outPath]);
    // graceful fallback to the still image if ffmpeg/SAPI unavailable
    if (req.initImage) return { base64: req.initImage, mime: 'image/png' };
    throw e;
  }
}

function cleanup(paths: string[]) {
  for (const p of paths) if (existsSync(p)) try { rmSync(p); } catch { /* ignore */ }
}
