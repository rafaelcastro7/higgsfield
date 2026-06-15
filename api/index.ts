// Vercel serverless entry-point — self-contained Express app.
// On Vercel: GEN_ENGINE=placeholder, DB persists in /tmp within a function instance,
// all media returned as inline data URLs (no shared filesystem between instances).
// Local dev: use server/ directly (npm run dev in server/).
import type { VercelRequest, VercelResponse } from '@vercel/node';
import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import { randomUUID, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync } from 'node:fs';
import { resolve } from 'node:path';

/* ─── CONFIG ──────────────────────────────────────────────────────────────── */
const IS_VERCEL = !!process.env.VERCEL;
const DATA_DIR  = IS_VERCEL ? '/tmp/higgsfield' : resolve(process.cwd(), 'server', 'data');
const DB_PATH   = resolve(DATA_DIR, 'db.json');
const COSTS     = { image: 1, video: 8, speak: 5 } as const;
const STARTING_CREDITS = 50;

/* ─── PLACEHOLDER SVG ────────────────────────────────────────────────────── */
function placeholderSvg(seed: string, w: number, h: number, label: string): string {
  let s = 0;
  for (let i = 0; i < seed.length; i++) s = (s * 31 + seed.charCodeAt(i)) >>> 0;
  const h1 = s % 360;
  const h2 = (h1 + 60 + (s % 120)) % 360;
  const esc = (t: string) => t.replace(/[<&>]/g, (c: string) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c] ?? c));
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

function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
}

/* ─── DB ─────────────────────────────────────────────────────────────────── */
type Plan = 'free' | 'basic' | 'pro' | 'ultimate';
type Kind = 'image' | 'video' | 'speak';

interface User { id: string; email: string; name: string; passwordHash: string; credits: number; plan: Plan; avatarHue: number; createdAt: number; }
interface Asset { id: string; ownerId: string; ownerName: string; kind: Kind; prompt: string; model: string; preset?: string; url: string; poster?: string; width: number; height: number; likes: number; likedBy: string[]; createdAt: number; }
interface Schema { users: User[]; assets: Asset[]; tokens: Record<string, string>; seeded: boolean; }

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
  try {
    const tmp = DB_PATH + '.tmp';
    writeFileSync(tmp, JSON.stringify(dbState, null, 2));
    renameSync(tmp, DB_PATH);
  } catch {
    try { writeFileSync(DB_PATH, JSON.stringify(dbState, null, 2)); } catch { /* read-only fs */ }
  }
}
function persistDb() {
  if (writeTimer) clearTimeout(writeTimer);
  writeTimer = setTimeout(flushDb, 120);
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
const DIMS: [number, number][] = [[768,960],[768,768],[576,1024],[1024,576],[960,640]];

function seedIfNeeded() {
  if (dbState.seeded) return;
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
    const svg = placeholderSvg(prompt + p.kind, w, h, prompt.slice(0, 42));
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

// generation
app.post('/api/generate', h(async (req, res) => {
  const user = requireAuth(req, res); if (!user) return;
  const body = req.body as GenPayload;
  if (!['image', 'video', 'speak'].includes(body.kind))
    return res.status(400).json({ error: 'Invalid kind' });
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

export default function handler(req: VercelRequest, res: VercelResponse) {
  return app(req as unknown as Request, res as unknown as Response);
}
