import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { config } from './config.js';

const EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
  'video/mp4': 'mp4',
  'audio/wav': 'wav',
};

/** Persist a base64 blob to the media dir, return its public /media URL + filename. */
export function saveMedia(base64: string, mime: string): { url: string; file: string } {
  const ext = EXT[mime] || 'bin';
  const name = `${randomUUID()}.${ext}`;
  const path = resolve(config.mediaDir, name);
  writeFileSync(path, Buffer.from(base64, 'base64'));
  return { url: `/media/${name}`, file: path };
}

export function saveText(content: string, mime: string): { url: string; file: string } {
  const ext = EXT[mime] || 'txt';
  const name = `${randomUUID()}.${ext}`;
  const path = resolve(config.mediaDir, name);
  writeFileSync(path, content, 'utf8');
  return { url: `/media/${name}`, file: path };
}

/** A deterministic gradient SVG placeholder — used when no GPU/gateway is available. */
export function placeholderSvg(seed: string, w: number, h: number, label: string): string {
  let s = 0;
  for (let i = 0; i < seed.length; i++) s = (s * 31 + seed.charCodeAt(i)) >>> 0;
  const h1 = s % 360;
  const h2 = (h1 + 60 + (s % 120)) % 360;
  const esc = (t: string) => t.replace(/[<&>]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c] || c));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="hsl(${h1},60%,38%)"/>
    <stop offset="1" stop-color="hsl(${h2},55%,18%)"/>
  </linearGradient></defs>
  <rect width="${w}" height="${h}" fill="url(#g)"/>
  <text x="50%" y="92%" fill="rgba(255,255,255,.55)" font-family="sans-serif" font-size="${Math.round(w / 28)}"
    text-anchor="middle">${esc(label.slice(0, 42))}</text>
</svg>`;
}
