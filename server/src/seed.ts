import { randomUUID } from 'node:crypto';
import { db, type Kind } from './db.js';
import { hashPassword } from './auth.js';
import { placeholderSvg, saveText } from './media.js';

const DEMO_PROMPTS: { prompt: string; kind: Kind; model: string }[] = [
  { prompt: 'fashion editorial portrait, tokyo street at night, neon reflections', kind: 'image', model: 'Soul 2.0' },
  { prompt: 'overexposed 35mm film selfie, golden hour, candid', kind: 'image', model: 'Soul' },
  { prompt: 'cinematic still, lone figure in a foggy harbor, anamorphic', kind: 'video', model: 'Seedance 2.0' },
  { prompt: 'macro beauty shot, glossy skin, studio softbox', kind: 'image', model: 'Soul Cinema' },
  { prompt: 'astronaut walking across a neon desert, dolly in', kind: 'video', model: 'Sora 2' },
  { prompt: 'y2k flash photography, early 2000s digicam aesthetic', kind: 'image', model: 'Soul' },
  { prompt: 'dragon emerges behind subject, fire breath, fantasy epic', kind: 'video', model: 'Kling 2.5 Turbo' },
  { prompt: 'streetwear lookbook, urban backdrop, full body catalog lighting', kind: 'image', model: 'Soul 2.0' },
  { prompt: 'film noir portrait, hard shadows, venetian blinds', kind: 'image', model: 'Soul Cinema' },
  { prompt: 'drift racing sports car, tire smoke, neon night, motion blur', kind: 'video', model: 'Seedance 2.0' },
  { prompt: 'vogue magazine cover, glossy, designer wardrobe', kind: 'image', model: 'Soul 2.0' },
  { prompt: 'bullet time frozen action, camera arcs around subject', kind: 'video', model: 'Cinema Studio 3.5' },
  { prompt: 'desert fashion editorial, harsh sun, flowing fabric', kind: 'image', model: 'Soul' },
  { prompt: 'cyberpunk city, rain reflections, blade runner mood', kind: 'video', model: 'Veo 3' },
  { prompt: 'pastel dream portrait, soft haze, ethereal gradients', kind: 'image', model: 'Seedream 4.0' },
  { prompt: 'hero transform with energy aura, superhero power-up', kind: 'video', model: 'Kling 2.5 Turbo' },
  { prompt: 'studio headshot, neutral grey backdrop, soft key light', kind: 'image', model: 'Soul 2.0' },
  { prompt: 'aerial reveal lifting over a vast mountain range at dawn', kind: 'video', model: 'Sora 2' },
  { prompt: 'analog 80s photograph, warm grain, vintage lens character', kind: 'image', model: 'Soul' },
  { prompt: 'fpv drone flythrough of a glowing canyon, corkscrew motion', kind: 'video', model: 'Seedance 2.0' },
  { prompt: 'hyperreal HDR product shot, ultra sharp, perfect lighting', kind: 'image', model: 'Recraft 4.1' },
  { prompt: 'snorricam shot, subject fixed, world spins behind, dynamic', kind: 'video', model: 'Cinema Studio 3.5' },
  { prompt: 'moody low-key portrait, deep shadows, atmospheric', kind: 'image', model: 'Soul Cinema' },
  { prompt: 'walk away from a massive explosion, action hero, slow motion', kind: 'video', model: 'Sora 2' },
];

const DIMS = [
  [768, 960], [768, 768], [576, 1024], [1024, 576], [960, 640],
];

export function seedIfNeeded() {
  if (db.state.seeded) return;

  const demoUsers = [
    { name: 'Higgsfield', hue: 265 },
    { name: 'Aria Vega', hue: 320 },
    { name: 'Kenji Soul', hue: 200 },
    { name: 'Nova Frame', hue: 30 },
  ].map((d) => {
    const u = {
      id: `usr_${randomUUID().slice(0, 8)}`,
      email: `${d.name.toLowerCase().replace(/\s+/g, '.')}@higgsfield.local`,
      name: d.name,
      passwordHash: hashPassword(randomUUID()),
      credits: 9999,
      plan: 'ultimate' as const,
      avatarHue: d.hue,
      createdAt: Date.now(),
    };
    db.addUser(u);
    return u;
  });

  DEMO_PROMPTS.forEach((d, i) => {
    const owner = demoUsers[i % demoUsers.length];
    const [w, h] = DIMS[i % DIMS.length];
    const svg = placeholderSvg(d.prompt, w, h, d.model);
    const { url } = saveText(svg, 'image/svg+xml');
    db.addAsset({
      id: `as_seed_${i}`,
      ownerId: owner.id,
      ownerName: owner.name,
      kind: d.kind,
      prompt: d.prompt,
      model: d.model,
      url,
      width: w,
      height: h,
      likes: Math.floor(20 + ((i * 97) % 480)),
      likedBy: [],
      createdAt: Date.now() - i * 3600_000,
    });
  });

  db.state.seeded = true;
  db.flushNow();
  console.log(`[seed] created ${demoUsers.length} demo creators + ${DEMO_PROMPTS.length} community assets`);
}
