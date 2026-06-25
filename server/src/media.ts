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
  'audio/mpeg': 'mp3',
  'audio/flac': 'flac',
  'model/gltf-binary': 'glb',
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

/**
 * Persist a workflow manifest (the full record of how an asset was produced:
 * prompts, model, preset, engine, timing, and the event log) as a JSON sidecar
 * served from /media. Lets anyone reconstruct exactly what happened in a run.
 */
export function saveManifest(assetId: string, manifest: unknown): { url: string; file: string } {
  const name = `${assetId}.json`;
  const path = resolve(config.mediaDir, name);
  writeFileSync(path, JSON.stringify(manifest, null, 2), 'utf8');
  return { url: `/media/${name}`, file: path };
}

/** Waveform placeholder for music generation. */
export function placeholderWaveform(seed: string, w: number, h: number, label: string): string {
  let s = 0;
  for (let i = 0; i < seed.length; i++) s = (s * 31 + seed.charCodeAt(i)) >>> 0;
  const rng = (n: number) => { s = (s * 1664525 + 1013904223) >>> 0; return s % n; };
  const hue1 = rng(360);
  const hue2 = (hue1 + 120) % 360;
  const fs = Math.round(w / 30);
  const esc = (t: string) => t.replace(/[<&>]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c] || c));
  const centerY = h * 0.5;
  const maxBarH = h * 0.38;
  const nBars = Math.floor(w / 7);
  const barW = Math.max(2, (w / nBars) - 2);
  const bars = Array.from({ length: nBars }, (_, i) => {
    const barH = maxBarH * (0.1 + (rng(100) / 100) * 0.9);
    const x = (i / nBars) * w;
    const op = (40 + rng(60)) / 100;
    return `<rect x="${x.toFixed(1)}" y="${(centerY - barH / 2).toFixed(1)}" width="${barW.toFixed(1)}" height="${barH.toFixed(1)}" rx="2" fill="hsl(${hue1},70%,60%)" opacity="${op.toFixed(2)}"/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs><linearGradient id="wbg" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="hsl(${hue2},40%,12%)"/>
    <stop offset="100%" stop-color="hsl(${hue1},35%,7%)"/>
  </linearGradient></defs>
  <rect width="${w}" height="${h}" fill="url(#wbg)"/>
  ${bars.join('\n  ')}
  <line x1="0" y1="${centerY}" x2="${w}" y2="${centerY}" stroke="rgba(255,255,255,0.08)" stroke-width="1"/>
  <rect x="${Math.round((w - Math.min(label.length * fs * 0.55, w - 32)) / 2 - 10)}" y="${h - fs * 2.6}" width="${Math.round(Math.min(label.length * fs * 0.55, w - 32) + 20)}" height="${fs * 1.7}" rx="${fs * 0.45}" fill="rgba(0,0,0,.5)"/>
  <text x="50%" y="${h - fs * 1.2}" fill="rgba(255,255,255,.85)" font-family="system-ui,sans-serif" font-size="${fs}" font-weight="500" text-anchor="middle">${esc(label.slice(0, 38))}</text>
</svg>`;
}

/** Isometric 3D wireframe placeholder for mesh generation. */
export function placeholder3D(seed: string, w: number, h: number, label: string): string {
  let s = 0;
  for (let i = 0; i < seed.length; i++) s = (s * 31 + seed.charCodeAt(i)) >>> 0;
  const rng = (n: number) => { s = (s * 1664525 + 1013904223) >>> 0; return s % n; };
  const hue = rng(360);
  const fs = Math.round(w / 30);
  const esc = (t: string) => t.replace(/[<&>]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c] || c));
  const cx = w / 2, cy = h * 0.44, sz = Math.min(w, h) * 0.3;
  // Isometric cube vertices
  const top = `${cx},${cy - sz * 0.5} ${cx + sz * 0.7},${cy - sz * 0.15} ${cx},${cy + sz * 0.2} ${cx - sz * 0.7},${cy - sz * 0.15}`;
  const right = `${cx + sz * 0.7},${cy - sz * 0.15} ${cx + sz * 0.7},${cy + sz * 0.5} ${cx},${cy + sz * 0.85} ${cx},${cy + sz * 0.2}`;
  const left = `${cx - sz * 0.7},${cy - sz * 0.15} ${cx - sz * 0.7},${cy + sz * 0.5} ${cx},${cy + sz * 0.85} ${cx},${cy + sz * 0.2}`;
  const dot = (x: number, y: number) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3" fill="hsl(${hue},70%,65%)" opacity="0.85"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <rect width="${w}" height="${h}" fill="hsl(${hue},25%,8%)"/>
  <g stroke="hsl(${hue},70%,55%)" stroke-width="1.5">
    <polygon points="${top}" fill="hsl(${hue},40%,20%)" fill-opacity="0.45"/>
    <polygon points="${right}" fill="hsl(${hue},35%,15%)" fill-opacity="0.5"/>
    <polygon points="${left}" fill="hsl(${hue},30%,12%)" fill-opacity="0.5"/>
    <line x1="${cx - sz * 0.35}" y1="${cy - sz * 0.325}" x2="${cx + sz * 0.35}" y2="${cy + sz * 0.025}" stroke-width="0.75" opacity="0.5"/>
    <line x1="${cx}" y1="${cy - sz * 0.5}" x2="${cx}" y2="${cy + sz * 0.2}" stroke-width="0.75" opacity="0.5"/>
    <line x1="${cx - sz * 0.35}" y1="${cy + sz * 0.025}" x2="${cx + sz * 0.35}" y2="${cy - sz * 0.325}" stroke-width="0.75" opacity="0.5"/>
  </g>
  ${dot(cx, cy + sz * 0.85)}${dot(cx + sz * 0.7, cy + sz * 0.5)}${dot(cx - sz * 0.7, cy + sz * 0.5)}${dot(cx, cy - sz * 0.5)}
  <rect x="${Math.round((w - Math.min(label.length * fs * 0.55, w - 32)) / 2 - 10)}" y="${h - fs * 2.6}" width="${Math.round(Math.min(label.length * fs * 0.55, w - 32) + 20)}" height="${fs * 1.7}" rx="${fs * 0.45}" fill="rgba(0,0,0,.5)"/>
  <text x="50%" y="${h - fs * 1.2}" fill="rgba(255,255,255,.85)" font-family="system-ui,sans-serif" font-size="${fs}" font-weight="500" text-anchor="middle">${esc(label.slice(0, 38))}</text>
</svg>`;
}

/** Analysis card placeholder for vision/VLM outputs. */
export function placeholderVision(seed: string, w: number, h: number): string {
  let s = 0;
  for (let i = 0; i < seed.length; i++) s = (s * 31 + seed.charCodeAt(i)) >>> 0;
  const rng = (n: number) => { s = (s * 1664525 + 1013904223) >>> 0; return s % n; };
  const hue = rng(360);
  const fs = Math.round(w / 32);
  const lh = fs * 1.7;
  const scenes = ['Indoor scene', 'Outdoor scene', 'Abstract composition', 'Portrait', 'Landscape'];
  const moods = ['Energetic', 'Calm', 'Dramatic', 'Melancholic', 'Joyful', 'Mysterious'];
  const colors = ['Blue', 'Red', 'Green', 'Warm orange', 'Deep purple', 'Teal'];
  const lines = [
    { text: 'Vision Analysis', bold: true, color: 'rgba(255,255,255,0.95)' },
    { text: '─'.repeat(32), bold: false, color: 'rgba(255,255,255,0.2)' },
    { text: `Scene: ${scenes[rng(scenes.length)]}`, bold: false, color: 'rgba(255,255,255,0.75)' },
    { text: `Objects detected: ${3 + rng(9)}`, bold: false, color: 'rgba(255,255,255,0.75)' },
    { text: `Mood: ${moods[rng(moods.length)]}`, bold: false, color: 'rgba(255,255,255,0.75)' },
    { text: `Dominant color: ${colors[rng(colors.length)]}`, bold: false, color: 'rgba(255,255,255,0.75)' },
    { text: '', bold: false, color: 'transparent' },
    { text: `Confidence: ${75 + rng(24)}%`, bold: false, color: 'rgba(255,255,255,0.55)' },
    { text: `Quality: ${['High', 'Very High', 'Excellent'][rng(3)]}`, bold: false, color: 'rgba(255,255,255,0.55)' },
  ];
  const startY = (h - lines.length * lh) / 2;
  const textEls = lines.map((l, i) =>
    `<text x="${w * 0.07}" y="${startY + i * lh + lh}" fill="${l.color}" font-family="monospace,system-ui" font-size="${l.bold ? fs * 1.1 : fs * 0.9}" font-weight="${l.bold ? 600 : 400}">${l.text}</text>`
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <rect width="${w}" height="${h}" fill="hsl(${hue},20%,7%)"/>
  <rect width="${w}" height="${fs * 2.8}" fill="hsl(${hue},50%,20%)" fill-opacity="0.5"/>
  <circle cx="${w * 0.055}" cy="${fs * 1.4}" r="${fs * 0.65}" fill="hsl(${hue},70%,55%)"/>
  ${textEls.join('\n  ')}
</svg>`;
}

// Cinematic color palettes: [highlight, midtone, shadow] hues
const CINEMATIC_PALETTES: [number, number, number][] = [
  [35,  12,  280], // Golden Hour  — warm amber + deep violet
  [200, 260, 310], // Neon Noir    — teal + indigo + magenta
  [25,  340, 200], // Beauty       — peach + rose + cool cyan
  [150, 85,  40],  // Nature       — emerald + chartreuse + amber
  [270, 190, 50],  // Abstract     — violet + sky + gold
];

/** Generate city building silhouettes with glowing windows. */
function buildingsSvg(w: number, h: number, hue: number, rng: (n: number) => number): string {
  const horizonY = Math.round(h * 0.52);
  const els: string[] = [];
  // Ground plane
  els.push(`<rect x="0" y="${horizonY}" width="${w}" height="${h - horizonY}" fill="hsl(${hue},25%,4%)"/>`);
  // Reflection shimmer
  els.push(`<rect x="0" y="${horizonY}" width="${w}" height="2" fill="hsl(${hue},70%,40%)" opacity="0.25"/>`);
  const nB = 10 + rng(8);
  for (let i = 0; i < nB; i++) {
    const bw = Math.round(w * (0.04 + rng(11) / 100));
    const bh = Math.round(h * (0.12 + rng(36) / 100));
    const bx = Math.round((i / nB) * w + rng(Math.max(1, Math.round(w / nB))));
    const by = horizonY - bh;
    els.push(`<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" fill="hsl(${hue},18%,6%)"/>`);
    // Neon glow behind building tops
    els.push(`<rect x="${bx - 2}" y="${by}" width="${bw + 4}" height="4" fill="hsl(${(hue + 30) % 360},80%,60%)" opacity="0.35"/>`);
    // Windows
    const nW = 1 + rng(6);
    for (let j = 0; j < nW; j++) {
      const wx = bx + 3 + rng(Math.max(1, bw - 6));
      const wy = by + 6 + rng(Math.max(1, bh - 10));
      const wHue = (hue + 40 + rng(80)) % 360;
      els.push(`<rect x="${wx}" y="${wy}" width="2" height="3" fill="hsl(${wHue},90%,75%)" opacity="${(0.5 + rng(5) / 10).toFixed(1)}"/>`);
    }
    // Reflection (mirrored, faded)
    const refY = horizonY + (horizonY - by);
    if (refY < h) {
      els.push(`<rect x="${bx}" y="${horizonY}" width="${bw}" height="${Math.min(bh * 0.3, h - horizonY)}" fill="hsl(${hue},18%,8%)" opacity="0.4"/>`);
    }
  }
  return els.join('\n  ');
}

/** Generate a mountain/hill horizon silhouette. */
function mountainSvg(w: number, h: number, hue: number, rng: (n: number) => number): string {
  const baseY = Math.round(h * 0.6);
  const pts: string[] = [`0,${h}`];
  const nPts = 10 + rng(8);
  for (let i = 0; i <= nPts; i++) {
    const x = Math.round((i / nPts) * w);
    const y = Math.round(baseY - rng(Math.round(baseY * 0.45)));
    pts.push(`${x},${y}`);
  }
  pts.push(`${w},${h}`);
  // Second layer (darker, closer)
  const pts2: string[] = [`0,${h}`];
  const nPts2 = 8 + rng(5);
  for (let i = 0; i <= nPts2; i++) {
    const x = Math.round((i / nPts2) * w);
    const y = Math.round(baseY * 0.85 - rng(Math.round(baseY * 0.25)));
    pts2.push(`${x},${y}`);
  }
  pts2.push(`${w},${h}`);
  return `<polygon points="${pts.join(' ')}" fill="hsl(${hue},30%,10%)" opacity="0.85"/>
  <polygon points="${pts2.join(' ')}" fill="hsl(${hue},25%,7%)"/>`;
}

/** Rich cinematic placeholder — 5 distinct art-directed styles with vignette, bokeh, and grain. */
export function placeholderSvg(seed: string, w: number, h: number, label: string): string {
  let s = 0;
  for (let i = 0; i < seed.length; i++) s = (s * 31 + seed.charCodeAt(i)) >>> 0;
  const rng = (n: number) => { s = (s * 1664525 + 1013904223) >>> 0; return s % n; };

  const style = rng(5);
  const [h1, h2, h3] = CINEMATIC_PALETTES[style];

  // Main light source position
  const lx = Math.round(w * (0.1 + rng(80) / 100));
  const ly = Math.round(h * (0.02 + rng(45) / 100));

  // Bokeh circles (blurred translucent circles for depth-of-field effect)
  const nBokeh = 7 + rng(9);
  const bokeh = Array.from({ length: nBokeh }, (_, i) => {
    const bx = rng(w);
    const by = rng(h);
    const r  = 12 + rng(55);
    const bh = (h1 + i * 43) % 360;
    const op = (10 + rng(22)) / 100;
    return `<circle cx="${bx}" cy="${by}" r="${r}" fill="hsl(${bh},80%,70%)" opacity="${op.toFixed(2)}" filter="url(#ph-blur)"/>`;
  });

  // Scene-specific background elements
  let sceneEls = '';
  if (style === 1) {
    sceneEls = buildingsSvg(w, h, h1, rng);
  } else if (style === 3) {
    sceneEls = mountainSvg(w, h, h2, rng);
  } else if (style === 0) {
    // Golden hour: sun disk + atmospheric haze band
    const sx = Math.round(w * (0.3 + rng(40) / 100));
    const sy = Math.round(h * (0.35 + rng(20) / 100));
    sceneEls = `<circle cx="${sx}" cy="${sy}" r="${Math.round(w * 0.06)}" fill="hsl(${h1},95%,80%)" opacity="0.85" filter="url(#ph-blur)"/>
  <rect x="0" y="${sy}" width="${w}" height="${Math.round(h * 0.08)}" fill="hsl(${h1},90%,60%)" opacity="0.08"/>`;
  } else if (style === 2) {
    // Beauty: central oval — warm skin-tone highlight
    const cx = Math.round(w * 0.5);
    const cy = Math.round(h * 0.4);
    sceneEls = `<ellipse cx="${cx}" cy="${cy}" rx="${Math.round(w * 0.28)}" ry="${Math.round(h * 0.34)}" fill="hsl(${h1},55%,22%)" opacity="0.55" filter="url(#ph-blur)"/>`;
  }
  // style 4 (abstract): gradient alone is enough

  // Diagonal light streak
  const streakOp = (8 + rng(10)) / 100;
  const streak = `<rect x="${Math.round(w * 0.1)}" y="0" width="${Math.round(w * 0.25)}" height="${h}"
    fill="hsl(${h1},70%,80%)" opacity="${streakOp.toFixed(2)}"
    transform="rotate(${-25 + rng(25)}, ${Math.round(w * 0.5)}, ${Math.round(h * 0.5)})"/>`;

  const esc = (t: string) => t.replace(/[<&>"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c] ?? c));

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <title>${esc(label.slice(0, 80))}</title>
  <defs>
    <radialGradient id="ph-bg" cx="${lx}" cy="${ly}" r="${Math.round(Math.max(w, h) * 1.15)}" gradientUnits="userSpaceOnUse">
      <stop offset="0%"   stop-color="hsl(${h1},62%,38%)"/>
      <stop offset="42%"  stop-color="hsl(${h2},52%,18%)"/>
      <stop offset="100%" stop-color="hsl(${h3},45%,6%)"/>
    </radialGradient>
    <radialGradient id="ph-vig" cx="50%" cy="50%" r="68%">
      <stop offset="25%" stop-color="transparent"/>
      <stop offset="100%" stop-color="rgba(0,0,0,0.76)"/>
    </radialGradient>
    <filter id="ph-blur"><feGaussianBlur stdDeviation="9"/></filter>
    <filter id="ph-grain" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.68" numOctaves="3" stitchTiles="stitch" result="t"/>
      <feColorMatrix type="saturate" values="0" in="t" result="g"/>
      <feBlend in="SourceGraphic" in2="g" mode="overlay" result="b"/>
      <feComposite in="b" in2="SourceGraphic" operator="in"/>
    </filter>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#ph-bg)"/>
  ${sceneEls}
  ${bokeh.join('\n  ')}
  ${streak}
  <rect width="${w}" height="${h}" fill="url(#ph-vig)"/>
  <rect width="${w}" height="${h}" filter="url(#ph-grain)" opacity="0.09"/>
</svg>`;
}
