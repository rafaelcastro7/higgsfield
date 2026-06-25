// Vercel serverless entry-point — self-contained Express app.
// On Vercel: GEN_ENGINE=placeholder, DB persists in /tmp within a function instance,
// all media returned as inline data URLs (no shared filesystem between instances).
// Local dev: use server/ directly (npm run dev in server/).
import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import { randomUUID, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync } from 'node:fs';
import { resolve } from 'node:path';

/* ─── CONFIG ──────────────────────────────────────────────────────────────── */
const IS_VERCEL = !!process.env.VERCEL;
const DATA_DIR  = IS_VERCEL ? '/tmp/higgsfield' : resolve(process.cwd(), 'server', 'data');
const DB_PATH   = resolve(DATA_DIR, 'db.json');
const COSTS     = { image: 1, video: 8, speak: 3, music: 3, edit: 2, threed: 10, vision: 1 } as const;
const STARTING_CREDITS = 50;

/* ─── PLACEHOLDER SVG ────────────────────────────────────────────────────── */
function placeholderSvg(seed: string, w: number, h: number, label: string): string {
  let s = 0;
  for (let i = 0; i < seed.length; i++) s = (s * 31 + seed.charCodeAt(i)) >>> 0;
  const rng = (n: number) => { s = (s * 1664525 + 1013904223) >>> 0; return s % n; };

  const hue1 = rng(360);
  const hue2 = (hue1 + 60 + rng(80)) % 360;
  const hue3 = (hue1 + 180 + rng(40)) % 360;
  const cx   = Math.round(w * (0.25 + rng(50) / 100));
  const cy   = Math.round(h * (0.15 + rng(40) / 100));
  const freq = (0.6 + rng(8) / 10).toFixed(2);
  const oct  = 3 + rng(3);

  const shapes: string[] = [];
  const nShapes = 2 + rng(3);
  for (let i = 0; i < nShapes; i++) {
    const sx  = rng(w);
    const sy  = rng(h);
    const r   = Math.round(w * (0.2 + rng(30) / 100));
    const oph = (hue1 + i * 97) % 360;
    const op  = (20 + rng(25)) / 100;
    shapes.push(`<circle cx="${sx}" cy="${sy}" r="${r}" fill="hsl(${oph},70%,60%)" fill-opacity="${op}"/>`);
  }

  const fs  = Math.round(w / 30);
  const lw  = Math.min(label.length * fs * 0.55, w - 32);
  const esc = (t: string) => t.replace(/[<&>]/g, (c: string) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c] ?? c));

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <radialGradient id="bg" cx="${cx}" cy="${cy}" r="${Math.round(Math.max(w,h)*0.85)}" gradientUnits="userSpaceOnUse">
      <stop offset="0%"   stop-color="hsl(${hue1},60%,36%)"/>
      <stop offset="55%"  stop-color="hsl(${hue2},55%,22%)"/>
      <stop offset="100%" stop-color="hsl(${hue3},50%,10%)"/>
    </radialGradient>
    <filter id="noise" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="${oct}" stitchTiles="stitch" result="t"/>
      <feColorMatrix type="saturate" values="0" in="t" result="grey"/>
      <feBlend in="SourceGraphic" in2="grey" mode="overlay" result="blend"/>
      <feComposite in="blend" in2="SourceGraphic" operator="in"/>
    </filter>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#bg)"/>
  ${shapes.join('\n  ')}
  <rect width="${w}" height="${h}" fill="transparent" filter="url(#noise)" opacity="0.12"/>
  <rect x="${Math.round((w - lw) / 2 - 10)}" y="${h - fs * 2.6}" width="${Math.round(lw + 20)}" height="${fs * 1.7}" rx="${fs * 0.45}"
    fill="rgba(0,0,0,.45)"/>
  <text x="50%" y="${h - fs * 1.2}" fill="rgba(255,255,255,.88)" font-family="system-ui,sans-serif" font-size="${fs}"
    font-weight="500" text-anchor="middle">${esc(label.slice(0, 38))}</text>
</svg>`;
}

function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
}

function placeholderWaveform(seed: string, w: number, h: number, label: string): string {
  let s = 0;
  for (let i = 0; i < seed.length; i++) s = (s * 31 + seed.charCodeAt(i)) >>> 0;
  const rng = (n: number) => { s = (s * 1664525 + 1013904223) >>> 0; return s % n; };
  const hue1 = rng(360), hue2 = (hue1 + 120) % 360;
  const fs = Math.round(w / 30), centerY = h * 0.5, maxBarH = h * 0.38, nBars = Math.floor(w / 7);
  const barW = Math.max(2, (w / nBars) - 2);
  const esc = (t: string) => t.replace(/[<&>]/g, (c: string) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c] ?? c));
  const bars = Array.from({ length: nBars }, (_, i) => {
    const barH = maxBarH * (0.1 + rng(100) / 100 * 0.9), x = (i / nBars) * w, op = (40 + rng(60)) / 100;
    return `<rect x="${x.toFixed(1)}" y="${(centerY - barH / 2).toFixed(1)}" width="${barW.toFixed(1)}" height="${barH.toFixed(1)}" rx="2" fill="hsl(${hue1},70%,60%)" opacity="${op.toFixed(2)}"/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs><linearGradient id="wbg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="hsl(${hue2},40%,12%)"/><stop offset="100%" stop-color="hsl(${hue1},35%,7%)"/></linearGradient></defs>
  <rect width="${w}" height="${h}" fill="url(#wbg)"/>
  ${bars.join('\n  ')}
  <line x1="0" y1="${centerY}" x2="${w}" y2="${centerY}" stroke="rgba(255,255,255,0.08)" stroke-width="1"/>
  <text x="50%" y="${h - fs * 1.2}" fill="rgba(255,255,255,.85)" font-family="system-ui,sans-serif" font-size="${fs}" font-weight="500" text-anchor="middle">${esc(label.slice(0, 38))}</text>
</svg>`;
}

function placeholder3D(seed: string, w: number, h: number, label: string): string {
  let s = 0;
  for (let i = 0; i < seed.length; i++) s = (s * 31 + seed.charCodeAt(i)) >>> 0;
  const rng = (n: number) => { s = (s * 1664525 + 1013904223) >>> 0; return s % n; };
  const hue = rng(360), fs = Math.round(w / 30);
  const esc = (t: string) => t.replace(/[<&>]/g, (c: string) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c] ?? c));
  const cx = w / 2, cy = h * 0.44, sz = Math.min(w, h) * 0.3;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <rect width="${w}" height="${h}" fill="hsl(${hue},25%,8%)"/>
  <g stroke="hsl(${hue},70%,55%)" stroke-width="1.5">
    <polygon points="${cx},${cy - sz * 0.5} ${cx + sz * 0.7},${cy - sz * 0.15} ${cx},${cy + sz * 0.2} ${cx - sz * 0.7},${cy - sz * 0.15}" fill="hsl(${hue},40%,20%)" fill-opacity="0.45"/>
    <polygon points="${cx + sz * 0.7},${cy - sz * 0.15} ${cx + sz * 0.7},${cy + sz * 0.5} ${cx},${cy + sz * 0.85} ${cx},${cy + sz * 0.2}" fill="hsl(${hue},35%,15%)" fill-opacity="0.5"/>
    <polygon points="${cx - sz * 0.7},${cy - sz * 0.15} ${cx - sz * 0.7},${cy + sz * 0.5} ${cx},${cy + sz * 0.85} ${cx},${cy + sz * 0.2}" fill="hsl(${hue},30%,12%)" fill-opacity="0.5"/>
  </g>
  <text x="50%" y="${h - fs * 1.2}" fill="rgba(255,255,255,.85)" font-family="system-ui,sans-serif" font-size="${fs}" font-weight="500" text-anchor="middle">${esc(label.slice(0, 38))}</text>
</svg>`;
}

function placeholderVision(seed: string, w: number, h: number): string {
  let s = 0;
  for (let i = 0; i < seed.length; i++) s = (s * 31 + seed.charCodeAt(i)) >>> 0;
  const rng = (n: number) => { s = (s * 1664525 + 1013904223) >>> 0; return s % n; };
  const hue = rng(360), fs = Math.round(w / 32), lh = fs * 1.7;
  const scenes = ['Indoor scene', 'Outdoor scene', 'Portrait', 'Landscape', 'Abstract'];
  const moods = ['Energetic', 'Calm', 'Dramatic', 'Joyful', 'Mysterious'];
  const colors = ['Blue', 'Red', 'Warm orange', 'Teal', 'Deep purple'];
  const lines = [
    { t: 'Vision Analysis', b: true }, { t: '─'.repeat(28), b: false },
    { t: `Scene: ${scenes[rng(scenes.length)]}`, b: false },
    { t: `Objects: ${3 + rng(9)}`, b: false }, { t: `Mood: ${moods[rng(moods.length)]}`, b: false },
    { t: `Color: ${colors[rng(colors.length)]}`, b: false }, { t: '', b: false },
    { t: `Confidence: ${75 + rng(24)}%`, b: false },
  ];
  const startY = (h - lines.length * lh) / 2;
  const els = lines.map((l, i) =>
    `<text x="${w * 0.07}" y="${startY + i * lh + lh}" fill="rgba(255,255,255,${l.b ? 0.9 : 0.65})" font-family="monospace,system-ui" font-size="${l.b ? fs * 1.05 : fs * 0.88}" font-weight="${l.b ? 600 : 400}">${l.t}</text>`
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <rect width="${w}" height="${h}" fill="hsl(${hue},20%,7%)"/>
  <rect width="${w}" height="${fs * 2.8}" fill="hsl(${hue},50%,20%)" fill-opacity="0.5"/>
  ${els.join('\n  ')}
</svg>`;
}

/* ─── DB ─────────────────────────────────────────────────────────────────── */
type Plan = 'free' | 'basic' | 'pro' | 'ultimate';
type Kind = 'image' | 'video' | 'speak' | 'music' | 'edit' | 'threed' | 'vision';

interface User { id: string; email: string; name: string; passwordHash: string; credits: number; plan: Plan; avatarHue: number; createdAt: number; }
interface Asset { id: string; ownerId: string; ownerName: string; kind: Kind; prompt: string; model: string; preset?: string; url: string; poster?: string; width: number; height: number; likes: number; likedBy: string[]; createdAt: number; }
interface Schema { users: User[]; assets: Asset[]; tokens: Record<string, string>; seeded: boolean; seedVersion?: number; }

const EMPTY: Schema = { users: [], assets: [], tokens: {}, seeded: false };

function loadDb(): Schema {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  if (!existsSync(DB_PATH)) return { ...EMPTY };
  try { return { ...EMPTY, ...JSON.parse(readFileSync(DB_PATH, 'utf8')) }; }
  catch { return { ...EMPTY }; }
}

let dbState: Schema = loadDb();
let writeTimer: ReturnType<typeof setTimeout> | null = null;

function flushDb() {
  const payload = JSON.stringify(dbState, null, 2);
  try {
    const tmp = `${DB_PATH}.${process.pid}.${Date.now()}.tmp`;
    writeFileSync(tmp, payload);
    renameSync(tmp, DB_PATH);
  } catch {
    try { writeFileSync(DB_PATH, payload); } catch { /* read-only fs */ }
  }
}
function persistDb() {
  if (writeTimer) clearTimeout(writeTimer);
  writeTimer = setTimeout(() => {
    writeTimer = null;
    flushDb();
  }, 120);
}

const db = {
  get state() { return dbState; },
  save: persistDb,
  flushNow: flushDb,
  findUserByEmail: (e: string) => dbState.users.find(u => u.email.toLowerCase() === e.toLowerCase()),
  findUserById:    (id: string) => dbState.users.find(u => u.id === id),
  addUser(u: User) { dbState.users.push(u); persistDb(); return u; },
  setToken(tok: string, uid: string) { dbState.tokens[tok] = uid; persistDb(); },
  userByToken(tok: string) { const id = dbState.tokens[tok]; return id ? db.findUserById(id) : undefined; },
  revokeToken(tok: string) { delete dbState.tokens[tok]; persistDb(); },
  addAsset(a: Asset) { dbState.assets.unshift(a); persistDb(); return a; },
  findAsset(id: string) { return dbState.assets.find(a => a.id === id); },
  communityAssets() { return dbState.assets; },
  userAssets(uid: string) { return dbState.assets.filter(a => a.ownerId === uid); },
};

/* ─── AUTH ───────────────────────────────────────────────────────────────── */
function hashPassword(plain: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(plain, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}
function verifyPassword(plain: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  try {
    const derived = scryptSync(plain, salt, 64);
    return timingSafeEqual(derived, Buffer.from(hash, 'hex'));
  } catch { return false; }
}
function newToken(): string { return randomUUID().replace(/-/g, '') + randomBytes(8).toString('hex'); }
function currentUser(req: Request): User | undefined {
  const h = req.headers.authorization;
  if (!h?.startsWith('Bearer ')) return undefined;
  return db.userByToken(h.slice(7));
}
function publicUser(u: User) {
  return { id: u.id, email: u.email, name: u.name, credits: u.credits, plan: u.plan, avatarHue: u.avatarHue };
}

/* ─── SEED ───────────────────────────────────────────────────────────────── */
const DEMO_PROMPTS: { prompt: string; kind: Kind; model: string }[] = [
  { prompt: 'fashion editorial portrait, tokyo street at night, neon reflections', kind: 'image', model: 'FLUX.1 dev' },
  { prompt: 'overexposed 35mm film selfie, golden hour, candid moment', kind: 'image', model: 'FLUX.1 schnell' },
  { prompt: 'cinematic still, lone figure in a foggy harbor, anamorphic', kind: 'video', model: 'Wan 2.2 T2V' },
  { prompt: 'macro beauty shot, glossy skin, studio softbox, high detail', kind: 'image', model: 'FLUX.1 dev' },
  { prompt: 'astronaut walking across a neon desert, slow dolly in', kind: 'video', model: 'HunyuanVideo' },
  { prompt: 'y2k flash photography, early 2000s digicam aesthetic', kind: 'image', model: 'SDXL Lightning' },
  { prompt: 'dragon emerges behind subject, fire breath, fantasy epic', kind: 'video', model: 'CogVideoX-5B' },
  { prompt: 'streetwear lookbook, urban backdrop, full body catalog lighting', kind: 'image', model: 'FLUX.1 dev' },
  { prompt: 'film noir portrait, hard shadows, venetian blinds', kind: 'image', model: 'SD 3.5 Large' },
  { prompt: 'drift racing sports car, tire smoke, neon night, motion blur', kind: 'video', model: 'Wan 2.2 I2V' },
  { prompt: 'vogue magazine cover, glossy, designer wardrobe, bold composition', kind: 'image', model: 'HunyuanImage 3.0' },
  { prompt: 'bullet time frozen action, camera arcs around subject', kind: 'video', model: 'Wan 2.2 T2V' },
  { prompt: 'desert fashion editorial, harsh sun, flowing fabric', kind: 'image', model: 'FLUX.1 dev' },
  { prompt: 'cyberpunk city, rain reflections, blade runner mood', kind: 'video', model: 'LTX-Video 13B' },
  { prompt: 'pastel dream portrait, soft haze, ethereal gradients', kind: 'image', model: 'FLUX.2 Klein' },
  { prompt: 'hero transform with energy aura, superhero power-up sequence', kind: 'video', model: 'Wan 2.2 T2V' },
  { prompt: 'studio headshot, neutral grey backdrop, soft key light', kind: 'image', model: 'FLUX.1 schnell' },
  { prompt: 'aerial reveal lifting over a vast mountain range at dawn', kind: 'video', model: 'HunyuanVideo' },
  { prompt: 'analog 80s photograph, warm grain, vintage lens character', kind: 'image', model: 'SD 3.5 Large' },
  { prompt: 'fpv drone flythrough of a glowing canyon, corkscrew motion', kind: 'video', model: 'Wan 2.2 5B' },
  { prompt: 'hyperreal HDR product shot, ultra sharp, perfect studio lighting', kind: 'image', model: 'HunyuanImage 3.0' },
  { prompt: 'snorricam shot, subject fixed, world spins behind', kind: 'video', model: 'CogVideoX-5B' },
  { prompt: 'moody low-key portrait, deep shadows, atmospheric bokeh', kind: 'image', model: 'FLUX.1 dev' },
  { prompt: 'walk away from a massive explosion, action hero, slow motion', kind: 'video', model: 'Wan 2.2 T2V' },
  // Music
  { prompt: 'epic cinematic orchestral score, rising tension, Hans Zimmer style', kind: 'music', model: 'Stable Audio Open' },
  { prompt: 'lo-fi hip hop, vinyl crackle, mellow beats, study music', kind: 'music', model: 'MusicGen Large' },
  { prompt: 'ambient drone, deep pads, Brian Eno style, meditative', kind: 'music', model: 'AudioLDM 2 Music' },
  // Edit
  { prompt: 'replace background with neon cyberpunk city at night', kind: 'edit', model: 'FLUX.1 Fill' },
  { prompt: 'transform to oil painting, impressionist brush strokes', kind: 'edit', model: 'InstructPix2Pix' },
  // 3D
  { prompt: 'futuristic space helmet with glowing visor', kind: 'threed', model: 'TripoSG' },
  { prompt: 'low poly game-ready medieval castle, stylized', kind: 'threed', model: 'InstantMesh' },
  // Vision
  { prompt: 'Describe the artistic style and composition of this image', kind: 'vision', model: 'Qwen2.5-VL 7B' },
  { prompt: 'What mood does this image convey and why?', kind: 'vision', model: 'Gemma 3 4B Vision' },
];
const DIMS: [number, number][] = [[768,960],[768,768],[576,1024],[1024,576],[960,640]];

const SEED_VERSION = 2;

function seedIfNeeded() {
  if (dbState.seeded && dbState.seedVersion === SEED_VERSION) return;
  // reset assets & users on version bump so new model names show up
  if (dbState.seedVersion !== SEED_VERSION) {
    dbState.assets = [];
    dbState.users = dbState.users.filter(u => !u.email.endsWith('@higgsfield.local'));
  }
  const demoUsers = [
    { name: 'Higgsfield', hue: 265 }, { name: 'Aria Vega', hue: 320 },
    { name: 'Kenji Soul', hue: 200 },  { name: 'Nova Frame', hue: 30 },
  ].map(d => db.addUser({
    id: `usr_${randomUUID().slice(0, 8)}`, email: `${d.name.toLowerCase().replace(/\s+/g,'.')}@higgsfield.local`,
    name: d.name, passwordHash: hashPassword(randomUUID()), credits: 9999,
    plan: 'ultimate', avatarHue: d.hue, createdAt: Date.now(),
  }));

  DEMO_PROMPTS.forEach((d, i) => {
    const owner = demoUsers[i % demoUsers.length];
    const [w, h] = DIMS[i % DIMS.length];
    const url = svgDataUrl(placeholderSvg(d.prompt, w, h, d.model));
    db.addAsset({
      id: `as_seed_${i}`, ownerId: owner.id, ownerName: owner.name, kind: d.kind,
      prompt: d.prompt, model: d.model, url, width: w, height: h,
      likes: Math.floor(20 + ((i * 97) % 480)), likedBy: [], createdAt: Date.now() - i * 3600_000,
    });
  });
  dbState.seeded = true;
  dbState.seedVersion = SEED_VERSION;
  flushDb();
}

/* ─── GENERATION (placeholder only on Vercel) ────────────────────────────── */
interface Job { id: string; status: 'queued'|'running'|'done'|'error'; kind: Kind; ownerId: string; assetId?: string; error?: string; ts: number; }
const jobs = new Map<string, Job>();

interface GenPayload { kind: Kind; prompt: string; model: string; presetId?: string; presetPrompt?: string; negative?: string; width?: number; height?: number; initImage?: string; enhance?: boolean; }

function createJob(user: User, p: GenPayload): { jobId: string } {
  const id = `bff_${Date.now().toString(36)}_${randomUUID().slice(0, 6)}`;
  jobs.set(id, { id, status: 'queued', kind: p.kind, ownerId: user.id, ts: Date.now() });
  user.credits -= COSTS[p.kind] ?? 1;
  db.save();
  void runJob(id, user, p);
  if (jobs.size > 200) {
    const old = [...jobs.values()].sort((a, b) => a.ts - b.ts).slice(0, jobs.size - 200);
    old.forEach(j => jobs.delete(j.id));
  }
  return { jobId: id };
}

async function runJob(id: string, user: User, p: GenPayload) {
  const job = jobs.get(id);
  if (!job) return;
  job.status = 'running';
  try {
    await new Promise(r => setTimeout(r, 700)); // simulate work
    const w = p.width || 768, h = p.height || 768;
    const prompt = [p.prompt, p.presetPrompt].filter(Boolean).join(', ') || p.model;
    let svg: string;
    if (p.kind === 'music') {
      svg = placeholderWaveform(prompt + p.kind, w, h, prompt.slice(0, 38));
    } else if (p.kind === 'threed') {
      svg = placeholder3D(prompt + p.kind, w, h, prompt.slice(0, 38));
    } else if (p.kind === 'vision') {
      svg = placeholderVision(prompt + p.kind, w, h);
    } else {
      svg = placeholderSvg(prompt + p.kind, w, h, prompt.slice(0, 38));
    }
    const url = svgDataUrl(svg);
    const asset = db.addAsset({
      id: `as_${Date.now().toString(36)}_${randomUUID().slice(0, 6)}`,
      ownerId: user.id, ownerName: user.name, kind: p.kind,
      prompt: (p.prompt || p.presetPrompt || '').slice(0, 400),
      model: p.model, preset: p.presetId, url, width: w, height: h,
      likes: 0, likedBy: [], createdAt: Date.now(),
    });
    job.assetId = asset.id;
    job.status = 'done';
  } catch (e) {
    user.credits += COSTS[p.kind] ?? 1;
    db.save();
    job.error = (e as Error).message;
    job.status = 'error';
  }
}

/* ─── EXPRESS APP ────────────────────────────────────────────────────────── */
seedIfNeeded();

const app = express();
app.use(cors());
app.use(express.json({ limit: '24mb' }));

const h = (fn: (req: Request, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => fn(req, res).catch(next);

function publicAsset(a: Asset, viewerId?: string) {
  return { id: a.id, ownerId: a.ownerId, ownerName: a.ownerName, kind: a.kind, prompt: a.prompt,
    model: a.model, preset: a.preset, url: a.url, poster: a.poster, width: a.width, height: a.height,
    likes: a.likes, liked: viewerId ? a.likedBy.includes(viewerId) : false, createdAt: a.createdAt };
}
function requireAuth(req: Request, res: Response): User | null {
  const user = currentUser(req);
  if (!user) { res.status(401).json({ error: 'Not authenticated' }); return null; }
  return user;
}

// health
app.get('/api/health', h(async (_req, res) => {
  res.json({ ok: true, engine: 'placeholder', gateway: false, comfyUp: false });
}));

// auth
app.post('/api/auth/signup', h(async (req, res) => {
  const { email, password, name } = req.body as { email?: string; password?: string; name?: string };
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });
  if (password.length < 4) return res.status(400).json({ error: 'Password too short' });
  if (db.findUserByEmail(email)) return res.status(409).json({ error: 'Email already registered' });
  const user = db.addUser({ id: `usr_${Date.now().toString(36)}`, email, name: name || email.split('@')[0],
    passwordHash: hashPassword(password), credits: STARTING_CREDITS, plan: 'free',
    avatarHue: Math.floor(Math.random() * 360), createdAt: Date.now() });
  const token = newToken(); db.setToken(token, user.id);
  res.json({ token, user: publicUser(user) });
}));

app.post('/api/auth/login', h(async (req, res) => {
  const { email, password } = req.body as { email?: string; password?: string };
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });
  const user = db.findUserByEmail(email);
  if (!user || !verifyPassword(password, user.passwordHash))
    return res.status(401).json({ error: 'Invalid credentials' });
  const token = newToken(); db.setToken(token, user.id);
  res.json({ token, user: publicUser(user) });
}));

app.get('/api/auth/me', h(async (req, res) => {
  const user = requireAuth(req, res); if (!user) return;
  res.json({ user: publicUser(user) });
}));

// Guest auto-login — no registration required for personal use
app.post('/api/auth/guest', h(async (_req, res) => {
  const GUEST_EMAIL = 'guest@local';
  let user = db.findUserByEmail(GUEST_EMAIL);
  if (!user) {
    const salt = randomBytes(16).toString('hex');
    const hash = scryptSync('guest_local_only', salt, 64).toString('hex');
    user = db.addUser({
      id: 'usr_guest', email: GUEST_EMAIL, name: 'Guest',
      passwordHash: `${salt}:${hash}`, credits: 9999, plan: 'ultimate',
      avatarHue: 265, createdAt: Date.now(),
    });
  }
  const token = newToken(); db.setToken(token, user.id);
  res.json({ token, user: publicUser(user) });
}));

// generation
app.post('/api/generate', h(async (req, res) => {
  const user = requireAuth(req, res); if (!user) return;
  const body = req.body as GenPayload;
  const VALID_KINDS: Kind[] = ['image', 'video', 'speak', 'music', 'edit', 'threed', 'vision'];
  if (!VALID_KINDS.includes(body.kind))
    return res.status(400).json({ error: 'Invalid kind' });
  if (body.kind === 'speak' && !body.initImage)
    return res.status(400).json({ error: 'Speak requires an avatar image' });
  if (body.kind === 'vision' && !body.initImage)
    return res.status(400).json({ error: 'Vision requires an uploaded image' });
  if (!body.prompt?.trim() && !body.presetPrompt)
    return res.status(400).json({ error: 'Prompt or preset required' });
  const cost = COSTS[body.kind] ?? 1;
  if (user.credits < cost) return res.status(402).json({ error: `Not enough credits (need ${cost})` });
  const { jobId } = createJob(user, body);
  res.json({ jobId });
}));

app.get('/api/jobs/:id', h(async (req, res) => {
  const viewer = currentUser(req);
  const job = jobs.get(String(req.params.id));
  if (!job) return res.status(404).json({ error: 'Job not found' });
  const asset = job.assetId ? db.findAsset(job.assetId) : undefined;
  res.json({ id: job.id, status: job.status, error: job.error,
    asset: asset ? publicAsset(asset, viewer?.id) : undefined });
}));

// galleries
app.get('/api/community', h(async (req, res) => {
  const viewer = currentUser(req);
  const cursor = Math.max(0, Number(req.query.cursor) || 0);
  const size = 24;
  const all = db.communityAssets();
  const items = all.slice(cursor, cursor + size).map(a => publicAsset(a, viewer?.id));
  const next = cursor + size < all.length ? cursor + size : null;
  res.json({ items, next });
}));

app.get('/api/me/library', h(async (req, res) => {
  const user = requireAuth(req, res); if (!user) return;
  res.json({ items: db.userAssets(user.id).map(a => publicAsset(a, user.id)) });
}));

app.post('/api/assets/:id/like', h(async (req, res) => {
  const user = requireAuth(req, res); if (!user) return;
  const asset = db.findAsset(String(req.params.id));
  if (!asset) return res.status(404).json({ error: 'Asset not found' });
  const idx = asset.likedBy.indexOf(user.id);
  if (idx >= 0) { asset.likedBy.splice(idx, 1); asset.likes = Math.max(0, asset.likes - 1); }
  else { asset.likedBy.push(user.id); asset.likes += 1; }
  db.save();
  res.json({ likes: asset.likes, liked: idx < 0 });
}));

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[error]', err.message);
  res.status(500).json({ error: err.message || 'Internal error' });
});

export default function handler(req: Request, res: Response) {
  return app(req, res);
}
