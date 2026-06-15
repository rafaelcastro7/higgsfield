// The Higgsfield catalog — models, aesthetic presets (Soul), camera-motion presets,
// and viral effect presets. Each entry maps a marketing concept onto a concrete
// local generation recipe (prompt fragment + gateway engine/params) so the clone
// actually produces output via the generation-stack gateway (:7900).

export type GenKind = 'image' | 'video' | 'speak';

export interface ModelDef {
  id: string;
  name: string;
  kind: GenKind;
  blurb: string;
  badge?: string;
  /** gateway engine hint */
  engine: string;
  /** relative tile aspect for the model card */
  accent?: string;
}

export interface Preset {
  id: string;
  name: string;
  category: string;
  /** appended to the user prompt to steer the look/motion */
  prompt: string;
  /** optional negative prompt additions */
  negative?: string;
  kind: GenKind;
}

/* ----------------------------- IMAGE MODELS ----------------------------- */
export const IMAGE_MODELS: ModelDef[] = [
  { id: 'soul', name: 'Soul', kind: 'image', engine: 'sdxl-turbo', badge: 'Flagship', blurb: 'Hyper-real, fashion-grade photography with built-in aesthetic taste.' },
  { id: 'soul-2', name: 'Soul 2.0', kind: 'image', engine: 'sdxl-turbo', badge: 'New', blurb: 'Higher fidelity, sharper skin and fabric detail, better text.' },
  { id: 'soul-cinema', name: 'Soul Cinema', kind: 'image', engine: 'sdxl-turbo', blurb: 'Cinematic color science and anamorphic framing for stills.' },
  { id: 'recraft', name: 'Recraft 4.1', kind: 'image', engine: 'sdxl-turbo', blurb: 'Vector-aware, brand-consistent graphics and logos.' },
  { id: 'nano-banana', name: 'Nano Banana Pro', kind: 'image', engine: 'sd15', blurb: 'Fast, playful image edits and product placement.' },
  { id: 'seedream', name: 'Seedream 4.0', kind: 'image', engine: 'sdxl-turbo', blurb: 'Dreamlike illustration and concept art.' },
];

/* ----------------------------- VIDEO MODELS ----------------------------- */
export const VIDEO_MODELS: ModelDef[] = [
  { id: 'seedance-2', name: 'Seedance 2.0', kind: 'video', engine: 'img2vid', badge: 'Popular', blurb: 'High-quality motion in seconds from a still or prompt.' },
  { id: 'cinema-35', name: 'Cinema Studio 3.5', kind: 'video', engine: 'img2vid', blurb: 'Director-grade camera work and lighting continuity.' },
  { id: 'kling-25', name: 'Kling 2.5 Turbo', kind: 'video', engine: 'video', blurb: 'Fluid, fast text-to-video with strong physics.' },
  { id: 'sora-2', name: 'Sora 2', kind: 'video', engine: 'video', badge: 'New', blurb: 'Long, coherent shots tuned for social formats.' },
  { id: 'veo-3', name: 'Veo 3', kind: 'video', engine: 'video', blurb: 'Native-audio cinematic clips.' },
  { id: 'hailuo-02', name: 'MiniMax Hailuo 02', kind: 'video', engine: 'img2vid', blurb: 'Expressive character motion.' },
];

/* --------------------------- SOUL AESTHETIC PRESETS --------------------------- */
const soul = (id: string, name: string, category: string, prompt: string): Preset => ({
  id, name, category, prompt, kind: 'image',
  negative: 'lowres, blurry, deformed, extra fingers, watermark, text artifacts',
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

/* --------------------------- CAMERA MOTION PRESETS --------------------------- */
const motion = (id: string, name: string, category: string, prompt: string): Preset => ({
  id, name, category, prompt, kind: 'video',
  negative: 'static, jitter, warping, flicker, distorted',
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

/* --------------------------- VIRAL EFFECT PRESETS --------------------------- */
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

export const ASPECT_RATIOS = [
  { id: '1:1', label: 'Square 1:1', w: 768, h: 768 },
  { id: '4:5', label: 'Portrait 4:5', w: 768, h: 960 },
  { id: '9:16', label: 'Story 9:16', w: 576, h: 1024 },
  { id: '16:9', label: 'Wide 16:9', w: 1024, h: 576 },
  { id: '3:2', label: 'Photo 3:2', w: 960, h: 640 },
] as const;

/** Credit cost per generation kind (mirrors the BFF pricing). */
export const COSTS: Record<GenKind, number> = { image: 1, video: 8, speak: 5 };
