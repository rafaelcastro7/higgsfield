import { randomUUID } from 'node:crypto';
import { db, type Kind } from './db.js';
import { hashPassword } from './auth.js';
import { placeholderSvg, placeholderWaveform, placeholder3D, placeholderVision, saveText } from './media.js';

const SEED_VERSION = 6;

type DemoItem = { prompt: string; kind: Kind; model: string };

const DEMO_PROMPTS: DemoItem[] = [
  // IMAGE — editorial / portrait / lifestyle
  { prompt: 'fashion editorial portrait, tokyo street at night, neon reflections, 35mm cinematic', kind: 'image', model: 'FLUX.1 dev' },
  { prompt: 'overexposed 35mm film selfie, golden hour, candid moment, halation', kind: 'image', model: 'FLUX.1 schnell' },
  { prompt: 'macro beauty shot, glossy skin, studio softbox lighting, vogue editorial', kind: 'image', model: 'Ideogram 4.0' },
  { prompt: 'y2k flash photography, early 2000s digicam aesthetic, harsh fill light', kind: 'image', model: 'SDXL Lightning' },
  { prompt: 'hyperreal HDR product shot, ultra sharp, perfect studio lighting, 8K', kind: 'image', model: 'FLUX.2 Klein' },
  { prompt: 'film noir portrait, venetian blind shadows, high contrast, black and white', kind: 'image', model: 'SD 3.5 Large' },
  { prompt: 'streetwear lookbook, urban backdrop, full body, fashion catalog lighting', kind: 'image', model: 'FLUX.1 dev' },
  { prompt: 'pastel dream portrait, soft ethereal haze, blush tones, editorial', kind: 'image', model: 'PixArt-Σ' },
  { prompt: 'cyberpunk city portrait, neon magenta and cyan, rain-slicked street, blade runner', kind: 'image', model: 'FLUX.1 dev' },
  { prompt: 'golden hour backlight, warm rim light, dreamy bokeh, summer editorial', kind: 'image', model: 'Kolors' },
  { prompt: 'studio monochrome portrait, high contrast rembrandt light, fashion art', kind: 'image', model: 'SD 3.5 Large' },
  { prompt: 'underwater fashion shoot, floating fabric, caustic light rays, teal tones', kind: 'image', model: 'HunyuanImage 3.0' },
  { prompt: 'analog 1980s photograph, warm grain, vintage lens flare, summer', kind: 'image', model: 'FLUX.1 schnell' },
  { prompt: 'desert fashion editorial, harsh midday sun, sand dunes, flowing white fabric', kind: 'image', model: 'Ideogram 4.0' },
  // VIDEO — motion / cinematic
  { prompt: 'astronaut walking across a neon desert at dusk, slow dolly in, cinematic', kind: 'video', model: 'Wan 2.2 T2V' },
  { prompt: 'drift racing sports car, tire smoke billowing, neon night street, motion blur', kind: 'video', model: 'Wan 2.2 I2V' },
  { prompt: 'cyberpunk city rain, reflections on wet pavement, blade runner mood, atmospheric', kind: 'video', model: 'LTX-Video 13B' },
  { prompt: 'bullet time frozen moment, camera arcs around leaping subject, matrix style', kind: 'video', model: 'HunyuanVideo' },
  { prompt: 'aerial reveal lifting over vast mountain range at dawn, epic cinematic', kind: 'video', model: 'Wan 2.2 T2V' },
  { prompt: 'superhero energy aura power-up transformation, shockwave particles', kind: 'video', model: 'CogVideoX-5B' },
  { prompt: 'FPV drone flythrough tight canyon, immersive corkscrew motion', kind: 'video', model: 'LTX-Video 2B' },
  { prompt: 'ocean wave slow motion crash, water droplets crystalline, golden backlight', kind: 'video', model: 'AnimateDiff v3' },
  { prompt: 'levitating figure in mystical forest, glowing energy, calm ethereal motion', kind: 'video', model: 'Wan 2.2 5B' },
  { prompt: 'portal jump through dimensional warp, colorful energy ring, sci-fi', kind: 'video', model: 'CogVideoX-5B' },
  // SPEAK — talking head
  { prompt: 'Hello, welcome to my channel. Today we explore the future of AI generation.', kind: 'speak', model: 'Kokoro 82M' },
  { prompt: 'The future of creativity is open source and belongs to everyone.', kind: 'speak', model: 'F5-TTS' },
  { prompt: 'Introducing the world\'s first fully local multimodal AI studio.', kind: 'speak', model: 'Parler-TTS' },
  { prompt: 'Create anything you imagine — images, video, music, 3D — no cloud required.', kind: 'speak', model: 'Kokoro 82M' },
  // MUSIC — generative audio
  { prompt: 'Upbeat jazz trio, piano bass drums, 95 BPM, warm late-night club', kind: 'music', model: 'MusicGen Large' },
  { prompt: 'Epic cinematic orchestral swell, rising tension, action trailer music', kind: 'music', model: 'Stable Audio Open' },
  { prompt: 'Lo-fi hip hop beats, chill study session, vinyl crackle, rain sounds', kind: 'music', model: 'MusicGen Stereo' },
  { prompt: 'Darksynth retrowave, minor key, bass heavy, neon noir, Carpenter Brut style', kind: 'music', model: 'Stable Audio Open' },
  { prompt: 'Meditation music, tibetan singing bowls, ambient drone, healing frequencies', kind: 'music', model: 'AudioLDM 2 Music' },
  { prompt: 'Acoustic folk fingerpicking, warm guitar, indie storytelling, 70 BPM', kind: 'music', model: 'MusicGen Large' },
  // EDIT — img2img / inpainting
  { prompt: 'Remove background, replace with neon cyberpunk city skyline at night', kind: 'edit', model: 'FLUX.1 Fill' },
  { prompt: 'Add dramatic storm clouds to the sky, cinematic dark tone color grade', kind: 'edit', model: 'FLUX.1 Depth' },
  { prompt: 'Transform into oil painting, impressionist brush strokes, gallery quality', kind: 'edit', model: 'FLUX.1 Canny' },
  { prompt: 'Day to night transformation, moon, stars, dramatic city lighting', kind: 'edit', model: 'InstructPix2Pix' },
  { prompt: 'Add golden hour warm light, long shadows, sun rays filtering through', kind: 'edit', model: 'FLUX.1 Fill' },
  { prompt: 'Anime style conversion, cel shading, vibrant colors, Studio Ghibli aesthetic', kind: 'edit', model: 'ControlNet FLUX' },
  // ENHANCE - upscale / restore
  { prompt: '4x upscale of a cinematic street portrait, crisp skin texture and fabric detail', kind: 'enhance', model: 'Real-ESRGAN 4x' },
  { prompt: 'restore compressed face details while preserving natural lighting and identity', kind: 'enhance', model: 'CodeFormer' },
  { prompt: 'face restoration plus 4x upscale for a fashion editorial close-up', kind: 'enhance', model: 'Face + 4x' },
  // 3D — mesh generation
  { prompt: 'Futuristic space helmet, glowing visor, sci-fi design, high detail mesh', kind: 'threed', model: 'TripoSG' },
  { prompt: 'Ancient ceramic vase, intricate geometric patterns, museum quality', kind: 'threed', model: 'InstantMesh' },
  { prompt: 'Mechanical dragon skull, steampunk gears visible, ornate detail', kind: 'threed', model: 'TripoSG' },
  { prompt: 'Minimalist modernist chair, clean topology, product visualization', kind: 'threed', model: 'Shap-E' },
  // VISION — VLM analysis
  { prompt: 'What artistic style is this and how could I recreate it with an AI generator?', kind: 'vision', model: 'Qwen2.5-VL 72B' },
  { prompt: 'Describe the composition, lighting technique, and emotional mood of this image.', kind: 'vision', model: 'Gemma 3 27B Vision' },
  { prompt: 'Analyze as a professional photographer: aperture, focal length, post-processing style.', kind: 'vision', model: 'Qwen2.5-VL 7B' },
  { prompt: 'Generate 5 detailed AI prompts that would recreate or complement this image.', kind: 'vision', model: 'InternVL2 26B' },
  // FACESWAP — face replacement
  { prompt: 'Swap my face onto a celebrity portrait, seamless lighting and skin tone match', kind: 'faceswap', model: 'ReActor InSwapper' },
  { prompt: 'Face swap group photo — replace every face with a single source face, movie poster style', kind: 'faceswap', model: 'ReActor InSwapper' },
  { prompt: 'Swap face onto historical painting subject while preserving the original art style and brushwork', kind: 'faceswap', model: 'ReActor + GFPGAN' },
];

const DIMS: [number, number][] = [
  [768, 960], [768, 768], [576, 1024], [1024, 576], [960, 640],
  [768, 960], [576, 1024], [1024, 576],
];

function makePlaceholder(d: DemoItem, seed: number): string {
  const [w, h] = DIMS[seed % DIMS.length];
  switch (d.kind) {
    case 'speak':
    case 'music':
      return placeholderWaveform(d.prompt, w, h, d.model);
    case 'threed':
      return placeholder3D(d.prompt, w, h, d.model);
    case 'vision':
      return placeholderVision(d.prompt, w, h);
    default:
      return placeholderSvg(d.prompt, w, h, d.model);
  }
}

export function seedIfNeeded() {
  if (db.state.seeded && db.state.seedVersion >= SEED_VERSION) return;

  // Remove stale seed data on version bump
  if (db.state.seeded) {
    db.state.assets = db.state.assets.filter((a) => !a.id.startsWith('as_seed_'));
    db.state.users = db.state.users.filter(
      (u) => !u.email.endsWith('@higgsfield.local') && u.email !== 'guest@local'
    );
    db.state.tokens = {};
  }

  const demoUsers = [
    { name: 'Higgsfield',  hue: 265 },
    { name: 'Aria Vega',   hue: 320 },
    { name: 'Kenji Soul',  hue: 200 },
    { name: 'Nova Frame',  hue: 30  },
    { name: 'Luna Arts',   hue: 45  },
    { name: 'Riku Visual', hue: 150 },
    { name: 'Mia Studio',  hue: 180 },
    { name: 'Theo VFX',    hue: 90  },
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
    const svg = makePlaceholder(d, i);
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
      likes: Math.floor(15 + ((i * 83 + 37) % 620)),
      likedBy: [],
      createdAt: Date.now() - i * 2_700_000, // staggered ~45 min apart
    });
  });

  db.state.seeded = true;
  db.state.seedVersion = SEED_VERSION;
  db.flushNow();
  console.log(`[seed] v${SEED_VERSION}: ${demoUsers.length} demo creators + ${DEMO_PROMPTS.length} community assets`);
}
