#!/usr/bin/env node
/**
 * generate-showcase.mjs
 *
 * Calls our own BFF API to generate real images for the community gallery.
 * Run this script when the full stack is up (start-stack.ps1 completed).
 *
 * Usage:
 *   node scripts/generate-showcase.mjs
 *   node scripts/generate-showcase.mjs --count=6 --kind=image
 *
 * The generated assets appear in the community feed (Explore page) as
 * owned by the "Higgsfield" demo account.  They persist in data/db.json
 * across server restarts.
 */

import { parseArgs } from 'node:util';

const { values: args } = parseArgs({
  options: {
    count:  { type: 'string', default: '8' },
    kind:   { type: 'string', default: 'image' },
    host:   { type: 'string', default: 'http://localhost:4000' },
    token:  { type: 'string', default: '' },
  },
});

const COUNT = Math.min(20, Math.max(1, Number(args.count)));
const KIND  = args.kind;
const HOST  = args.host;

// Curated prompts per kind — chosen for visual diversity and AI art appeal
const PROMPTS = {
  image: [
    'fashion editorial portrait, tokyo street at night, neon reflections, 35mm cinematic',
    'golden hour backlight, warm rim light, dreamy bokeh, summer editorial, lens flare',
    'cyberpunk city portrait, neon magenta and cyan, rain-slicked street, blade runner',
    'overexposed 35mm film selfie, candid moment, halation, soft grain',
    'underwater fashion shoot, floating fabric, caustic light rays, teal tones',
    'desert fashion editorial, harsh midday sun, sand dunes, flowing white fabric',
    'studio monochrome portrait, rembrandt light, high contrast, editorial fashion',
    'analog 1980s photograph, warm grain, vintage lens flare, summer street',
    'macro beauty shot, glossy skin, studio softbox, vogue editorial quality',
    'film noir portrait, venetian blind shadows, high contrast black and white',
    'pastel dream portrait, soft ethereal haze, blush tones, dreamy bokeh',
    'streetwear lookbook, urban backdrop, full body, fashion catalog lighting',
    'hyperreal HDR product shot, ultra sharp, perfect studio lighting',
    'y2k flash photography, early 2000s digicam, harsh fill flash, authentic',
  ],
  video: [
    'astronaut walking across neon desert at dusk, slow dolly in, cinematic',
    'FPV drone flythrough tight canyon, immersive corkscrew motion, sunrise',
    'ocean wave slow motion crash, water droplets crystalline, golden backlight',
    'cyberpunk city rain, reflections on wet pavement, blade runner atmosphere',
    'bullet time frozen action, camera arcs around leaping subject',
    'aerial reveal lifting over vast mountain range at dawn, epic scale',
    'levitating figure in mystical forest, glowing energy particles, ethereal',
    'hero transforms with energy aura, superhero power-up shockwave sequence',
  ],
  music: [
    'epic cinematic orchestral swell, rising tension, action trailer, Hans Zimmer',
    'lo-fi hip hop beats, chill study session, vinyl crackle, rain sounds',
    'upbeat jazz trio, piano bass drums, 95 BPM, warm late-night club',
    'darksynth retrowave, minor key, bass heavy, neon noir, Carpenter Brut style',
    'acoustic folk fingerpicking, warm guitar, indie storytelling, 70 BPM',
    'ambient drone music, deep pads, atmospheric texture, meditative, Brian Eno',
  ],
  threed: [
    'futuristic space helmet, glowing visor, sci-fi design, high detail mesh',
    'mechanical dragon skull, steampunk gears visible, ornate surface detail',
    'ancient ceramic vase, intricate geometric patterns, museum quality',
    'minimalist modernist chair, clean topology, product visualization',
  ],
};

const prompts = (PROMPTS[KIND] ?? PROMPTS.image).slice(0, COUNT);

// First sign in as guest to get a token
async function signIn(host) {
  const res = await fetch(`${host}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Showcase Bot', email: `showcase.${Date.now()}@higgsfield.local`, password: 'showcase123' }),
  });
  if (!res.ok) {
    // Try login with demo account
    const res2 = await fetch(`${host}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'higgsfield@higgsfield.local', password: 'any' }),
    });
    if (!res2.ok) throw new Error('Cannot authenticate');
    const j2 = await res2.json();
    return j2.token;
  }
  const j = await res.json();
  return j.token;
}

async function generate(host, token, prompt, kind) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 600_000); // 10 min max
  try {
    const res = await fetch(`${host}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ prompt, kind, model: 'auto' }),
      signal: controller.signal,
    });
    if (!res.ok) {
      const text = await res.text().catch(() => res.status);
      throw new Error(`HTTP ${res.status}: ${text}`);
    }
    const j = await res.json();
    return j;
  } finally {
    clearTimeout(timeout);
  }
}

console.log(`\n[showcase] Generating ${prompts.length} ${KIND} assets against ${HOST}\n`);

let token = args.token;
if (!token) {
  try {
    token = await signIn(HOST);
    console.log('[showcase] Authenticated ✓');
  } catch (e) {
    console.error('[showcase] Auth failed — run with --token=<your_token>');
    process.exit(1);
  }
}

let ok = 0, fail = 0;
for (const [i, prompt] of prompts.entries()) {
  process.stdout.write(`  [${i + 1}/${prompts.length}] ${prompt.slice(0, 60)}…  `);
  try {
    const result = await generate(HOST, token, prompt, KIND);
    console.log(`✓ ${result.url ?? result.id ?? 'saved'}`);
    ok++;
  } catch (e) {
    console.log(`✗ ${e.message.slice(0, 80)}`);
    fail++;
  }
}

console.log(`\n[showcase] Done: ${ok} generated, ${fail} failed`);
console.log('[showcase] Refresh http://localhost:5173/explore to see results\n');
