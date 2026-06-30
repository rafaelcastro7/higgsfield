// The Higgsfield catalog — all open-source multimodal generative models, presets,
// and parameters. Engine field hints the local gateway (:7900) which ComfyUI workflow to use.

export type GenKind = 'image' | 'video' | 'speak' | 'music' | 'edit' | 'threed' | 'vision' | 'enhance' | 'faceswap';

export interface ModelDef {
  id: string;
  name: string;
  kind: GenKind;
  blurb: string;
  badge?: string;
  engine: string;
  accent?: string;
}

export interface Preset {
  id: string;
  name: string;
  category: string;
  prompt: string;
  negative?: string;
  kind: GenKind;
}

/* ─────────────────────────── IMAGE MODELS ─────────────────────────────── */
export const IMAGE_MODELS: ModelDef[] = [
  {
    id: 'flux-dev', name: 'FLUX.1 dev', kind: 'image', engine: 'flux-dev',
    badge: 'Flagship', accent: '#6e56cf',
    blurb: 'Black Forest Labs 12 B DiT — photorealistic flagship. GGUF Q5_K_S fits 8 GB VRAM.',
  },
  {
    id: 'flux-schnell', name: 'FLUX.1 schnell', kind: 'image', engine: 'flux-schnell',
    badge: 'Fast', accent: '#3b82f6',
    blurb: '4-step distilled — near-dev quality at 5× the speed.',
  },
  {
    id: 'flux2-klein', name: 'FLUX.2 Klein', kind: 'image', engine: 'flux2-klein',
    badge: 'New', accent: '#10b981',
    blurb: '4 B sub-second inference — iterate hundreds of variations per minute.',
  },
  {
    id: 'ideogram-4', name: 'Ideogram 4.0', kind: 'image', engine: 'sdxl-turbo',
    badge: 'SOTA', accent: '#f59e0b',
    blurb: 'Design Arena #1 — 9.3 B open-weight, best typography. 2 K native output.',
  },
  {
    id: 'sd35-large', name: 'SD 3.5 Large', kind: 'image', engine: 'sdxl-turbo',
    accent: '#ef4444',
    blurb: 'Stability AI 8 B MMDiT — best text rendering and complex compositions in the SD family.',
  },
  {
    id: 'sd35-medium', name: 'SD 3.5 Medium', kind: 'image', engine: 'sdxl-turbo',
    accent: '#f97316',
    blurb: '2.5 B fine-tuning-friendly — vast LoRA ecosystem, community custom styles.',
  },
  {
    id: 'sdxl-lightning', name: 'SDXL Lightning', kind: 'image', engine: 'sdxl-turbo',
    accent: '#eab308',
    blurb: 'ByteDance 4-step distilled — creative drafts in under 1 s on 8 GB.',
  },
  {
    id: 'pixart-sigma', name: 'PixArt-Σ', kind: 'image', engine: 'sdxl-turbo',
    accent: '#14b8a6',
    blurb: '0.9 B — 4 K support, smallest VRAM footprint, fastest single-image inference.',
  },
  {
    id: 'kolors', name: 'Kolors', kind: 'image', engine: 'sdxl-turbo',
    accent: '#ec4899',
    blurb: 'Kwai 2.6 B — photorealistic portraits and complex compositional prompts.',
  },
  {
    id: 'hunyuan-image', name: 'HunyuanImage 3.0', kind: 'image', engine: 'sdxl-turbo',
    accent: '#a855f7',
    blurb: 'Tencent 13 B MoE — stunning color science and 2 K+ detail.',
  },
];

/* ─────────────────────────── VIDEO MODELS ─────────────────────────────── */
export const VIDEO_MODELS: ModelDef[] = [
  {
    id: 'wan22-t2v', name: 'Wan 2.2 T2V', kind: 'video', engine: 'wan22-t2v',
    badge: 'SOTA', accent: '#6e56cf',
    blurb: 'Wan-AI 14 B MoE — best OSS text-to-video. 720 P @ 24 fps, 6-step generation.',
  },
  {
    id: 'wan22-i2v', name: 'Wan 2.2 I2V', kind: 'video', engine: 'wan22-i2v',
    badge: 'Popular', accent: '#3b82f6',
    blurb: 'Coherent physics and faithful motion transfer from any still image.',
  },
  {
    id: 'wan22-5b', name: 'Wan 2.2 5B', kind: 'video', engine: 'img2vid',
    accent: '#10b981',
    blurb: '5 B consumer variant — 720 P @ 24 fps on a single 8 GB card.',
  },
  {
    id: 'ltx-13b', name: 'LTX-Video 13B', kind: 'video', engine: 'ltx-video',
    badge: 'New', accent: '#f59e0b',
    blurb: 'Lightricks 13 B — real-time generation, distilled. First frame in ~2 s.',
  },
  {
    id: 'ltx-2b', name: 'LTX-Video 2B', kind: 'video', engine: 'ltx-video',
    accent: '#ef4444',
    blurb: '2 B edge variant — fastest OSS video, great for rapid iteration.',
  },
  {
    id: 'cogvideox-5b', name: 'CogVideoX-5B', kind: 'video', engine: 'cogvideo',
    accent: '#a855f7',
    blurb: 'Zhipu AI 5 B — strong physics simulation and multi-scene consistency.',
  },
  {
    id: 'hunyuan-video', name: 'HunyuanVideo', kind: 'video', engine: 'video',
    accent: '#14b8a6',
    blurb: 'Tencent 8.3 B — cinematic long shots, multimodal LLM text encoder.',
  },
  {
    id: 'animatediff', name: 'AnimateDiff v3', kind: 'video', engine: 'img2vid',
    accent: '#ec4899',
    blurb: 'Motion adapter for SDXL — thousands of community LoRAs and styles.',
  },
];

/* ─────────────────────────── SPEAK MODELS (TTS) ───────────────────────── */
export const SPEAK_MODELS: ModelDef[] = [
  {
    id: 'kokoro-82m', name: 'Kokoro 82M', kind: 'speak', engine: 'tts',
    badge: 'Arena #1', accent: '#6e56cf',
    blurb: 'TTS Arena champion Jan 2026 — 82 M params, 8 languages, 24 kHz. Runs on CPU.',
  },
  {
    id: 'f5-tts', name: 'F5-TTS', kind: 'speak', engine: 'tts',
    accent: '#3b82f6',
    blurb: 'Fast natural speech — multilingual, streaming support, emotional prosody.',
  },
  {
    id: 'parler-tts', name: 'Parler-TTS', kind: 'speak', engine: 'tts',
    accent: '#10b981',
    blurb: 'Describe the speaker in plain text — tone, gender, pace, environment.',
  },
  {
    id: 'bark', name: 'Bark', kind: 'speak', engine: 'tts',
    accent: '#f59e0b',
    blurb: 'Suno TTS — multilingual, sound effects, laughs, sighs, music clips.',
  },
  {
    id: 'oute-tts', name: 'OuteTTS', kind: 'speak', engine: 'tts',
    accent: '#ef4444',
    blurb: 'Real-time streaming — voice adaptation, ultra-low latency.',
  },
];

/* ─────────────────────────── MUSIC MODELS ─────────────────────────────── */
export const MUSIC_MODELS: ModelDef[] = [
  {
    id: 'stable-audio', name: 'Stable Audio Open', kind: 'music', engine: 'music',
    badge: 'Top', accent: '#6e56cf',
    blurb: 'Stability AI 1.9 B — 30 s stems and sound design, Apache 2.0 license.',
  },
  {
    id: 'musicgen-large', name: 'MusicGen Large', kind: 'music', engine: 'music',
    badge: 'Best', accent: '#3b82f6',
    blurb: 'Meta 3.9 B — style-controlled music generation with melody continuation.',
  },
  {
    id: 'musicgen-stereo', name: 'MusicGen Stereo', kind: 'music', engine: 'music',
    accent: '#10b981',
    blurb: 'Meta 1.4 B stereo — binaural output, great for background tracks.',
  },
  {
    id: 'audioldm2', name: 'AudioLDM 2', kind: 'music', engine: 'music',
    accent: '#f59e0b',
    blurb: 'CVSSP 1.1 B — general audio and sound effects, strong for film scoring.',
  },
  {
    id: 'audioldm2-music', name: 'AudioLDM 2 Music', kind: 'music', engine: 'music',
    accent: '#a855f7',
    blurb: 'Music-specific variant — genre and instrument control, 44 kHz output.',
  },
  {
    id: 'musicgen-small', name: 'MusicGen Small', kind: 'music', engine: 'music',
    accent: '#ec4899',
    blurb: 'Meta 0.56 B — ultra-fast, edge-device ready, real-time generation.',
  },
];

/* ─────────────────────────── EDIT MODELS ──────────────────────────────── */
export const EDIT_MODELS: ModelDef[] = [
  {
    id: 'flux-fill', name: 'FLUX.1 Fill', kind: 'edit', engine: 'flux-fill',
    badge: 'Best', accent: '#6e56cf',
    blurb: 'Black Forest Labs — inpainting & outpainting with minimal seam artifacts. 12 B.',
  },
  {
    id: 'flux-depth', name: 'FLUX.1 Depth', kind: 'edit', engine: 'flux-depth',
    accent: '#3b82f6',
    blurb: 'Depth-map conditioning — precise spatial control and structure preservation.',
  },
  {
    id: 'flux-canny', name: 'FLUX.1 Canny', kind: 'edit', engine: 'flux-canny',
    accent: '#10b981',
    blurb: 'Edge-map guidance — sketch-to-image and line-art refinement.',
  },
  {
    id: 'flux-ipadapter', name: 'FLUX IP-Adapter', kind: 'edit', engine: 'sdxl-turbo',
    accent: '#f59e0b',
    blurb: 'Style and reference image transfer — apply any look to any subject.',
  },
  {
    id: 'instruct-p2p', name: 'InstructPix2Pix', kind: 'edit', engine: 'sdxl-turbo',
    accent: '#ef4444',
    blurb: 'Text instruction-based editing — "make it sunset", "remove the car".',
  },
  {
    id: 'controlnet-flux', name: 'ControlNet FLUX', kind: 'edit', engine: 'sdxl-turbo',
    accent: '#a855f7',
    blurb: 'Pose, depth, and edge control for FLUX — pixel-perfect spatial guidance.',
  },
];

/* ─────────────────────────── 3D MODELS ────────────────────────────────── */
export const THREED_MODELS: ModelDef[] = [
  {
    id: 'triposg', name: 'TripoSG', kind: 'threed', engine: 'threed',
    badge: 'Top', accent: '#6e56cf',
    blurb: 'Stability 1.5 B — single image → high-fidelity 3D mesh in seconds.',
  },
  {
    id: 'instantmesh', name: 'InstantMesh', kind: 'threed', engine: 'threed',
    accent: '#3b82f6',
    blurb: 'Tencent ARC 0.6 B — 10-second image-to-3D, sparse-view architecture.',
  },
  {
    id: 'zero123pp', name: 'Zero123++', kind: 'threed', engine: 'threed',
    accent: '#10b981',
    blurb: 'Multi-view synthesis — consistent 3D perspectives from a single reference photo.',
  },
  {
    id: 'shape-e', name: 'Shap-E', kind: 'threed', engine: 'threed',
    accent: '#f59e0b',
    blurb: 'OpenAI 0.4 B — text or image → 3D mesh and NeRF, exportable GLB.',
  },
  {
    id: 'mvdream', name: 'MVDream', kind: 'threed', engine: 'threed',
    accent: '#ef4444',
    blurb: 'Multi-view diffusion — consistent 3D textures from text prompts.',
  },
  {
    id: 'crm', name: 'CRM', kind: 'threed', engine: 'threed',
    accent: '#a855f7',
    blurb: 'Convolutional reconstruction — image → fully textured mesh with UV unwrap.',
  },
];

/* ─────────────────────────── VISION MODELS (VLMs) ─────────────────────── */
export const VISION_MODELS: ModelDef[] = [
  {
    id: 'qwen25vl-72b', name: 'Qwen2.5-VL 72B', kind: 'vision', engine: 'vlm',
    badge: 'SOTA', accent: '#6e56cf',
    blurb: 'Qwen team 72 B — best open multimodal reasoning, charts, structured data, 4.1 T tokens.',
  },
  {
    id: 'qwen25vl-7b', name: 'Qwen2.5-VL 7B', kind: 'vision', engine: 'vlm',
    accent: '#3b82f6',
    blurb: 'Efficient 7 B — strong OCR, chart understanding, video captioning on 8 GB GPU.',
  },
  {
    id: 'gemma3-27b-v', name: 'Gemma 3 27B Vision', kind: 'vision', engine: 'vlm',
    accent: '#10b981',
    blurb: 'Google 27 B — 140+ languages, 128 K context, math and diagram reasoning.',
  },
  {
    id: 'gemma3-4b-v', name: 'Gemma 3 4B Vision', kind: 'vision', engine: 'vlm',
    accent: '#f59e0b',
    blurb: 'Google 4 B — GPT-4.5-level VQA, runs comfortably on any 8 GB card.',
  },
  {
    id: 'internvl2-26b', name: 'InternVL2 26B', kind: 'vision', engine: 'vlm',
    accent: '#ef4444',
    blurb: 'OpenGVLab 26 B — high-resolution OCR (896×896), document and table parsing.',
  },
  {
    id: 'paligemma2-10b', name: 'PaliGemma 2 10B', kind: 'vision', engine: 'vlm',
    accent: '#a855f7',
    blurb: 'Google 10 B — 448 px resolution, 1 000+ fine-tuned HuggingFace variants.',
  },
  {
    id: 'smolvlm-2b', name: 'SmolVLM 2.2B', kind: 'vision', engine: 'vlm',
    accent: '#14b8a6',
    blurb: 'HuggingFace 2.2 B — 4.9 GB RAM, real-time inference, mobile-ready VLM.',
  },
];

/* ──────────────────────── SOUL AESTHETIC PRESETS ──────────────────────── */
// Negative prompt consolidado para RealVisXL V5.0 — cubre artefactos de cara,
// anatomía, sobre-saturación y artefactos digitales que el modelo produce.
const REALVIS_NEGATIVE = '(worst quality, low quality:1.4), lowres, bad anatomy, bad hands, missing fingers, extra fingers, deformed, disfigured, watermark, text, signature, blurry, oversaturated, plastic skin, wax skin, chromatic aberration, (ugly:1.3), poorly drawn face, asymmetric eyes';

const soul = (id: string, name: string, category: string, prompt: string): Preset => ({
  id, name, category, prompt, kind: 'image',
  negative: REALVIS_NEGATIVE,
});

export const SOUL_PRESETS: Preset[] = [
  soul('iphone', 'iPhone Selfie', 'Realism', 'casual iphone selfie, natural skin texture, soft daylight, slight motion blur, authentic candid'),
  soul('tokyo', 'Tokyo Street', 'Editorial', 'tokyo street style, neon reflections, night, 35mm, cinematic grade, fashion editorial'),
  soul('overexposed', 'Overexposed Film', 'Film', 'overexposed 35mm film, blown highlights, halation, grainy, nostalgic'),
  soul('nailcheck', 'Nailcheck Beauty', 'Beauty', 'macro beauty shot, glossy skin, studio softbox, high detail, vogue beauty'),
  soul('polaroid', 'Polaroid', 'Film', 'instant polaroid photo, faded colors, soft focus, white border, 90s'),
  soul('editorial', 'Editorial Lens', 'Editorial', 'high fashion editorial, dramatic studio lighting, magazine cover composition'),
  soul('golden', 'Golden Hour', 'Realism', 'golden hour backlight, warm rim light, lens flare, dreamy bokeh'),
  soul('noir', 'Film Noir', 'Cinematic', 'black and white film noir, hard shadows, venetian blind light, moody'),
  soul('y2k', 'Y2K Flash', 'Vintage', 'y2k flash photography, harsh on-camera flash, early 2000s digicam aesthetic'),
  soul('cinematic', 'Cinematic Still', 'Cinematic', 'cinematic film still, anamorphic, teal and orange grade, shallow depth of field'),
  soul('streetwear', 'Streetwear Lookbook', 'Editorial', 'streetwear lookbook, urban backdrop, full body, fashion catalog lighting'),
  soul('passport', 'Studio Portrait', 'Realism', 'clean studio portrait, neutral grey backdrop, soft key light, professional headshot'),
  soul('vogue', 'Vogue Cover', 'Editorial', 'vogue magazine cover, glossy, bold composition, designer wardrobe'),
  soul('analog', 'Analog 80s', 'Vintage', '1980s analog photograph, warm tones, soft grain, vintage lens character'),
  soul('hdr', 'Hyperreal HDR', 'Realism', 'hyperreal hdr, ultra sharp, crisp details, perfect lighting, 8k'),
  soul('moody', 'Moody Tones', 'Cinematic', 'moody low-key lighting, desaturated, deep shadows, atmospheric'),
  soul('pastel', 'Pastel Dream', 'Stylized', 'soft pastel palette, dreamy haze, gentle gradients, ethereal'),
  soul('cyberpunk', 'Cyberpunk', 'Stylized', 'cyberpunk city, neon magenta and cyan, rain, blade runner mood'),
  soul('desert', 'Desert Editorial', 'Editorial', 'desert fashion editorial, harsh sun, sand dunes, flowing fabric'),
  soul('studio-bw', 'Studio B&W', 'Cinematic', 'monochrome studio portrait, high contrast, rembrandt lighting'),
];

/* ────────────────────── CAMERA MOTION PRESETS ─────────────────────────── */
const motion = (id: string, name: string, category: string, prompt: string): Preset => ({
  id, name, category, prompt, kind: 'video',
  negative: 'static, jitter, warping, flicker, distorted, blurry, low quality, watermark',
});

export const MOTION_PRESETS: Preset[] = [
  motion('dolly-in', 'Dolly In', 'Basic', 'smooth dolly in, camera pushes toward subject'),
  motion('dolly-out', 'Dolly Out', 'Basic', 'dolly out, camera pulls back revealing the scene'),
  motion('zoom-in', 'Zoom In', 'Basic', 'slow zoom in on subject'),
  motion('zoom-out', 'Zoom Out', 'Basic', 'zoom out to wide shot'),
  motion('crane-up', 'Crane Up', 'Cinematic', 'crane up, camera rises above the subject'),
  motion('crane-down', 'Crane Down', 'Cinematic', 'crane down, camera descends to eye level'),
  motion('orbit-left', 'Orbit Left', 'Cinematic', 'orbit left, camera circles around subject counter-clockwise'),
  motion('orbit-right', 'Orbit Right', 'Cinematic', 'orbit right, camera circles subject clockwise'),
  motion('crash-zoom', 'Crash Zoom', 'Dynamic', 'aggressive crash zoom into subject, snap punch-in'),
  motion('bullet-time', 'Bullet Time', 'VFX', 'bullet time, frozen action, camera arcs around subject, matrix style'),
  motion('snorricam', 'Snorricam', 'Dynamic', 'snorricam rig, subject fixed to frame, world spins behind'),
  motion('parallax', 'Parallax Sweep', 'Dynamic', 'parallax sweep, foreground and background separate with depth'),
  motion('fpv-drone', 'FPV Drone', 'Dynamic', 'fpv drone flythrough, fast corkscrew, immersive racing motion'),
  motion('handheld', 'Handheld', 'Realism', 'handheld documentary motion, subtle natural shake'),
  motion('whip-pan', 'Whip Pan', 'Dynamic', 'fast whip pan transition, motion blur'),
  motion('tracking', 'Tracking Shot', 'Cinematic', 'lateral tracking shot following the subject'),
  motion('tilt-up', 'Tilt Up', 'Basic', 'camera tilts up from feet to face'),
  motion('tilt-down', 'Tilt Down', 'Basic', 'camera tilts down'),
  motion('aerial', 'Aerial Reveal', 'Cinematic', 'aerial reveal, camera lifts to show vast landscape'),
  motion('vertigo', 'Vertigo (Dolly Zoom)', 'VFX', 'dolly zoom vertigo effect, background warps while subject stays'),
];

/* ─────────────────────── VIRAL EFFECT PRESETS ─────────────────────────── */
const viral = (id: string, name: string, prompt: string): Preset => ({
  id, name, category: 'Viral', prompt, kind: 'video',
  negative: 'static, low quality, distorted',
});

export const VIRAL_PRESETS: Preset[] = [
  viral('baseball', 'Baseball Game', 'subject hits a flaming baseball, explosive impact, stadium lights, slow motion'),
  viral('storm-giant', 'Storm Giant', 'subject becomes a colossal storm giant, lightning, towering clouds, epic scale'),
  viral('drift', 'Drift Racing', 'subject drifting a sports car, tire smoke, neon night street, motion blur'),
  viral('kungfu', 'Kung Fu Hit', 'cinematic kung fu strike, impact shockwave, dust burst, wuxia'),
  viral('dragon', 'Dragon Fantasy', 'a dragon emerges behind the subject, fire breath, fantasy epic'),
  viral('neon-city', 'Neon City', 'subject walks through a glowing neon cyberpunk city, rain reflections'),
  viral('explosion', 'Walk From Explosion', 'subject walks calmly away from a massive explosion, action hero'),
  viral('transform', 'Hero Transform', 'subject transforms with energy aura, superhero power-up sequence'),
  viral('snow', 'Snow Storm', 'sudden blizzard engulfs the subject, swirling snow, dramatic'),
  viral('levitate', 'Levitation', 'subject levitates with glowing energy, weightless, mystical'),
  viral('matrix', 'Matrix Dodge', 'subject dodges in slow motion, bullet trails, bending backward'),
  viral('portal', 'Portal Jump', 'subject jumps through a glowing portal, dimensional warp'),
];

/* ─────────────────────────── MUSIC PRESETS ────────────────────────────── */
const music = (id: string, name: string, category: string, prompt: string): Preset => ({
  id, name, category, prompt, kind: 'music',
});

export const MUSIC_PRESETS: Preset[] = [
  music('cinematic', 'Cinematic Score', 'Cinematic', 'epic orchestral film score, sweeping strings, powerful brass, rising tension, Hans Zimmer style'),
  music('lofi', 'Lo-fi Hip Hop', 'Chill', 'lo-fi hip hop, mellow beats, vinyl crackle, rain sounds, study music, 75 BPM'),
  music('ambient', 'Ambient Drone', 'Chill', 'ambient drone music, deep pads, atmospheric texture, meditative, Brian Eno style'),
  music('edm', 'Electronic Dance', 'Electronic', 'upbeat electronic dance music, driving bassline, four-on-the-floor, synth leads, 128 BPM'),
  music('jazz', 'Jazz Improv', 'Jazz', 'jazz improvisation, upright bass, brushed snare, piano, trumpet, late night club, 95 BPM'),
  music('rock', 'Rock Anthem', 'Rock', 'anthemic rock, electric guitar riff, powerful drums, arena chorus, stadium energy'),
  music('dark-synth', 'Dark Synth', 'Electronic', 'darksynth, retro synthwave, minor key, bass heavy, neon noir, Carpenter Brut style'),
  music('tropical', 'Tropical House', 'Electronic', 'tropical house, marimba, steel drum, breezy summer vibes, 110 BPM'),
  music('meditation', 'Meditation', 'Chill', 'meditation music, tibetan singing bowls, nature sounds, gentle, healing frequencies'),
  music('hiphop', 'Hip Hop Beat', 'Hip Hop', '90s boom bap hip hop, sampled soul, snappy snare, thick bassline, DJ Premier style'),
  music('folk', 'Acoustic Folk', 'Acoustic', 'acoustic folk, fingerpicking guitar, warm storytelling, indie folk'),
  music('classical', 'Classical Piano', 'Classical', 'solo piano classical, lyrical melody, expressive dynamics, Chopin nocturne style'),
];

/* ──────────────────────────── EDIT PRESETS ────────────────────────────── */
const edit = (id: string, name: string, category: string, prompt: string): Preset => ({
  id, name, category, prompt, kind: 'edit',
});

export const EDIT_PRESETS: Preset[] = [
  edit('bg-white', 'White Studio BG', 'Background', 'remove the background, replace with clean white studio background'),
  edit('bg-fantasy', 'Fantasy Background', 'Background', 'replace the background with an epic fantasy landscape, mountains, aurora borealis'),
  edit('bg-city', 'City Night BG', 'Background', 'replace the background with a blurred night city skyline, bokeh lights'),
  edit('colorize', 'Colorize B&W', 'Enhance', 'colorize this black and white photograph realistically, natural film color grading'),
  edit('day-to-night', 'Day to Night', 'Enhance', 'transform the scene from day to night, dramatic night lighting, moon, stars'),
  edit('enhance', 'Enhance Details', 'Enhance', 'enhance image quality, sharpen details, improve lighting, professional retouching'),
  edit('oil-paint', 'Oil Painting', 'Style', 'transform into an oil painting, impressionist brush strokes, rich texture, gallery quality'),
  edit('anime', 'Anime Style', 'Style', 'convert to anime art style, cel shading, vibrant colors, Studio Ghibli aesthetic'),
  edit('sketch', 'Pencil Sketch', 'Style', 'convert to pencil sketch drawing, detailed linework, graphite shading, artistic'),
  edit('outpaint', 'Expand Canvas', 'Inpaint', 'extend the image outward, generate matching background continuation seamlessly'),
  edit('lighting', 'Golden Hour Light', 'Enhance', 'add golden hour warm light, dramatic long shadows, warm sun rays'),
  edit('remove-obj', 'Remove Object', 'Inpaint', 'remove the selected object and fill with matching background seamlessly'),
];

/* ─────────────────────────── 3D PRESETS ───────────────────────────────── */
const threed = (id: string, name: string, category: string, prompt: string): Preset => ({
  id, name, category, prompt, kind: 'threed',
});

export const THREED_PRESETS: Preset[] = [
  threed('lowpoly', 'Low Poly Game', 'Game', 'low polygon count, flat shading, game-ready asset, mobile-friendly topology'),
  threed('pbr', 'PBR Realistic', 'Realistic', 'photorealistic PBR materials, physically-based rendering, 4K textures, high-detail mesh'),
  threed('anime-char', 'Anime Character', 'Stylized', 'stylized anime character, cel shading, clean topology, rig-ready for animation'),
  threed('arch', 'Architecture', 'Architecture', 'architectural model, clean geometry, accurate proportions, interior and exterior detail'),
  threed('scifi', 'Sci-Fi Hard Surface', 'Sci-Fi', 'sci-fi hard surface design, mechanical detail, panel lines, greebles, kit-bashed look'),
  threed('organic', 'Organic Nature', 'Organic', 'organic natural form, smooth surfaces, detailed topology, lifelike material'),
  threed('miniature', 'Tabletop Miniature', 'Game', 'tabletop miniature style, heroic proportions, FDM printable mesh, support-friendly'),
  threed('product', 'Product Viz', 'Product', 'clean product visualization, studio lighting, high detail surfaces, advertising quality'),
];

/* ─────────────────────────── VISION PRESETS ───────────────────────────── */
const vision = (id: string, name: string, category: string, prompt: string): Preset => ({
  id, name, category, prompt, kind: 'vision',
});

export const VISION_PRESETS: Preset[] = [
  vision('describe', 'Describe Scene', 'Analysis', 'Describe everything you see in this image in rich detail. Include objects, people, colors, mood, and composition.'),
  vision('objects', 'Detect Objects', 'Analysis', 'List all objects visible in this image with their approximate locations. Format as a structured list.'),
  vision('ocr', 'Extract Text (OCR)', 'Text', 'Extract all text visible in this image exactly as it appears. Preserve formatting and layout where possible.'),
  vision('composition', 'Composition Analysis', 'Analysis', 'Analyze the visual composition: rule of thirds, leading lines, focal points, depth, and visual balance.'),
  vision('mood', 'Mood & Tone', 'Analysis', 'Describe the emotional mood, tone, and atmosphere of this image. What feelings does it evoke and why?'),
  vision('photo-tech', 'Photography Analysis', 'Technical', 'Analyze as a professional photographer: lighting setup, estimated aperture and focal length, post-processing style.'),
  vision('alt-text', 'Generate Alt Text', 'Text', 'Generate a detailed, accurate alt text description for accessibility. Be concise but complete.'),
  vision('chart', 'Read Chart / Data', 'Text', 'Extract and explain all data, labels, trends, and insights from this chart, graph, or infographic.'),
  vision('issues', 'Find Issues', 'Technical', 'Identify any problems, defects, anomalies, or areas that need improvement in this image.'),
  vision('style', 'Identify Art Style', 'Analysis', 'Identify the artistic style, technique, historical period, and likely influences of this image.'),
  vision('prompt', 'Reverse Prompt', 'Creative', 'Write 5 detailed text-to-image prompts that would recreate or complement this image with an AI generator.'),
  vision('story', 'Tell the Story', 'Creative', 'What story does this image tell? Who are the subjects, what happened before, what happens next?'),
];

/* ──────────────────────── SHARED CONSTANTS ─────────────────────────────── */
export const ASPECT_RATIOS = [
  { id: '1:1', label: 'Square 1:1', w: 768, h: 768 },
  { id: '4:5', label: 'Portrait 4:5', w: 768, h: 960 },
  { id: '9:16', label: 'Story 9:16', w: 576, h: 1024 },
  { id: '16:9', label: 'Wide 16:9', w: 1024, h: 576 },
  { id: '3:2', label: 'Photo 3:2', w: 960, h: 640 },
] as const;

export const COSTS: Record<GenKind, number> = {
  image: 1,
  video: 8,
  speak: 3,
  music: 3,
  edit: 2,
  threed: 10,
  vision: 1,
  enhance: 1,
  faceswap: 2,
};

/* ─────────────────────────── ENHANCE MODELS ───────────────────────────── */
export const ENHANCE_MODELS: ModelDef[] = [
  {
    id: 'esrgan-4x', name: 'Real-ESRGAN 4x', kind: 'enhance', engine: 'esrgan-4x',
    blurb: 'GAN-based 4× upscale — sharpens details without hallucination. Runs on every GPU.',
    badge: 'READY', accent: '#22c55e',
  },
  {
    id: 'codeformer', name: 'CodeFormer', kind: 'enhance', engine: 'codeformer',
    blurb: 'Transformer face restoration — fixes blurry, compressed, or low-res faces.',
    badge: 'DL', accent: '#a855f7',
  },
  {
    id: 'face-upscale', name: 'Face + 4x', kind: 'enhance', engine: 'face-upscale',
    blurb: 'CodeFormer face restore → Real-ESRGAN 4x — maximum quality pipeline.',
    badge: 'DL', accent: '#f97316',
  },
];

/* ─────────────────────────── FACESWAP MODELS ─────────────────────────── */
export const FACESWAP_MODELS: ModelDef[] = [
  {
    id: 'reactor-inswapper', name: 'ReActor InSwapper', kind: 'faceswap', engine: 'reactor',
    badge: 'READY', accent: '#22c55e',
    blurb: 'InsightFace InSwapper 128 — real-time face swap via ReActor. Upload source face + target image.',
  },
  {
    id: 'reactor-gfpgan', name: 'ReActor + GFPGAN', kind: 'faceswap', engine: 'reactor',
    badge: 'PREMIUM', accent: '#a855f7',
    blurb: 'Face swap + GFPGAN face restoration — best quality, fixes lighting differences.',
  },
];

/* ─────────────────────────── ALL MODELS ───────────────────────────────── */
export const ALL_MODELS: ModelDef[] = [
  ...IMAGE_MODELS, ...VIDEO_MODELS, ...SPEAK_MODELS,
  ...MUSIC_MODELS, ...EDIT_MODELS, ...THREED_MODELS, ...VISION_MODELS, ...ENHANCE_MODELS, ...FACESWAP_MODELS,
];
