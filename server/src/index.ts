import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import { config, COSTS } from './config.js';
import { db, type Asset } from './db.js';
import { hashPassword, verifyPassword, newToken, currentUser, publicUser } from './auth.js';
import { createJob, getJob, pickEngine, type GeneratePayload } from './engines.js';
import { seedIfNeeded } from './seed.js';

seedIfNeeded();

const app = express();
app.use(cors());
app.use(express.json({ limit: '24mb' }));
app.use('/media', express.static(config.mediaDir, { maxAge: '7d' }));

// async wrapper
const h =
  (fn: (req: Request, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) =>
    fn(req, res).catch(next);

function publicAsset(a: Asset, viewerId?: string) {
  return {
    id: a.id,
    ownerId: a.ownerId,
    ownerName: a.ownerName,
    kind: a.kind,
    prompt: a.prompt,
    model: a.model,
    preset: a.preset,
    url: a.url,
    poster: a.poster,
    width: a.width,
    height: a.height,
    likes: a.likes,
    liked: viewerId ? a.likedBy.includes(viewerId) : false,
    createdAt: a.createdAt,
  };
}

function requireAuth(req: Request, res: Response) {
  const user = currentUser(req);
  if (!user) {
    res.status(401).json({ error: 'Not authenticated' });
    return null;
  }
  return user;
}

/* ------------------------------- health ------------------------------- */
app.get('/api/health', h(async (_req, res) => {
  const engine = pickEngine();
  const up = await engine.available();
  res.json({ ok: true, engine: engine.name, gateway: up, comfyUp: up });
}));

/* -------------------------------- auth -------------------------------- */
app.post('/api/auth/signup', h(async (req, res) => {
  const { email, password, name } = req.body as { email?: string; password?: string; name?: string };
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });
  if (password.length < 4) return res.status(400).json({ error: 'Password too short' });
  if (db.findUserByEmail(email)) return res.status(409).json({ error: 'Email already registered' });

  const user = db.addUser({
    id: `usr_${Date.now().toString(36)}`,
    email,
    name: name || email.split('@')[0],
    passwordHash: hashPassword(password),
    credits: config.startingCredits,
    plan: 'free',
    avatarHue: Math.floor(Math.random() * 360),
    createdAt: Date.now(),
  });
  const token = newToken();
  db.setToken(token, user.id);
  res.json({ token, user: publicUser(user) });
}));

app.post('/api/auth/login', h(async (req, res) => {
  const { email, password } = req.body as { email?: string; password?: string };
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });
  const user = db.findUserByEmail(email);
  if (!user || !verifyPassword(password, user.passwordHash))
    return res.status(401).json({ error: 'Invalid credentials' });
  const token = newToken();
  db.setToken(token, user.id);
  res.json({ token, user: publicUser(user) });
}));

app.get('/api/auth/me', h(async (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  res.json({ user: publicUser(user) });
}));

/* ----------------------------- generation ----------------------------- */
app.post('/api/generate', h(async (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const body = req.body as GeneratePayload;
  if (!['image', 'video', 'speak'].includes(body.kind))
    return res.status(400).json({ error: 'Invalid kind' });
  if (body.kind === 'speak' && !body.initImage)
    return res.status(400).json({ error: 'Speak requires an avatar image' });
  if (!body.prompt?.trim() && !body.presetPrompt)
    return res.status(400).json({ error: 'Prompt or preset required' });

  const cost = COSTS[body.kind] ?? 1;
  if (user.credits < cost) return res.status(402).json({ error: `Not enough credits (need ${cost})` });

  const { jobId } = createJob(user, body);
  res.json({ jobId });
}));

app.get('/api/jobs/:id', h(async (req, res) => {
  const user = currentUser(req);
  const job = getJob(req.params.id);
  if (!job) return res.status(404).json({ error: 'Job not found' });
  const asset = job.assetId ? db.findAsset(job.assetId) : undefined;
  res.json({
    id: job.id,
    status: job.status,
    error: job.error,
    asset: asset ? publicAsset(asset, user?.id) : undefined,
  });
}));

/* ------------------------------ galleries ----------------------------- */
app.get('/api/community', h(async (req, res) => {
  const user = currentUser(req);
  const cursor = Math.max(0, Number(req.query.cursor) || 0);
  const size = 24;
  const all = db.communityAssets();
  const items = all.slice(cursor, cursor + size).map((a) => publicAsset(a, user?.id));
  const next = cursor + size < all.length ? cursor + size : null;
  res.json({ items, next });
}));

app.get('/api/me/library', h(async (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const items = db.userAssets(user.id).map((a) => publicAsset(a, user.id));
  res.json({ items });
}));

app.post('/api/assets/:id/like', h(async (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const asset = db.findAsset(req.params.id);
  if (!asset) return res.status(404).json({ error: 'Asset not found' });
  const idx = asset.likedBy.indexOf(user.id);
  if (idx >= 0) {
    asset.likedBy.splice(idx, 1);
    asset.likes = Math.max(0, asset.likes - 1);
  } else {
    asset.likedBy.push(user.id);
    asset.likes += 1;
  }
  db.save();
  res.json({ likes: asset.likes, liked: idx < 0 });
}));

/* ------------------------------- errors ------------------------------- */
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[error]', err.message);
  res.status(500).json({ error: err.message || 'Internal error' });
});

app.listen(config.port, () => {
  console.log(`[bff] http://localhost:${config.port}  engine=${config.genEngine}  gateway=${config.gatewayUrl}`);
});
