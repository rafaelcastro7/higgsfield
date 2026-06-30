import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import { timingSafeEqual } from 'node:crypto';
import { config } from './config.js';
import { db, type Asset } from './db.js';
import { hashPassword, verifyPassword, newToken, currentUser, publicUser } from './auth.js';
import { createJob, getJob, pickEngine, genStats, type GeneratePayload } from './engines.js';
import { seedIfNeeded } from './seed.js';
import { purgeNonsenseAssets, pruneOrphanFiles, deleteAssetById } from './maintenance.js';
import { resolveModel, isRealKind } from './router.js';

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
    manifestUrl: a.manifestUrl,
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
  res.json({ ok: true, engine: engine.name, gateway: up, comfyUp: up, gen: genStats() });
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

// Guest auto-login — no registration required for personal use
app.post('/api/auth/guest', h(async (_req, res) => {
  const GUEST_EMAIL = 'guest@local';
  let user = db.findUserByEmail(GUEST_EMAIL);
  if (!user) {
    user = db.addUser({
      id: 'usr_guest',
      email: GUEST_EMAIL,
      name: 'Guest',
      passwordHash: hashPassword('guest_local_only'),
      credits: 9999,
      plan: 'ultimate',
      avatarHue: 265,
      createdAt: Date.now(),
    });
  }
  const token = newToken();
  db.setToken(token, user.id);
  res.json({ token, user: publicUser(user) });
}));

/* ----------------------------- generation ----------------------------- */
app.post('/api/generate', h(async (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const body = req.body as GeneratePayload;
  const VALID_KINDS = ['image', 'video', 'speak', 'music', 'edit', 'threed', 'vision', 'enhance', 'faceswap'];
  if (!VALID_KINDS.includes(body.kind))
    return res.status(400).json({ error: 'Invalid kind' });
  if (body.kind === 'speak' && !body.initImage)
    return res.status(400).json({ error: 'Speak requires an avatar image' });
  if (body.kind === 'vision' && !body.initImage)
    return res.status(400).json({ error: 'Vision requires an uploaded image' });
  if (body.kind === 'faceswap' && (!body.initImage || !body.sourceImage))
    return res.status(400).json({ error: 'Faceswap requires both target image (initImage) and source face (sourceImage)' });
  const VALID_EDIT_MODES = ['img2img', 'ipadapter', 'controlnet-canny', 'controlnet-depth', 'controlnet-pose'];
  if (body.editMode && !VALID_EDIT_MODES.includes(body.editMode))
    return res.status(400).json({ error: `Invalid editMode "${body.editMode}"` });
  const VALID_ENHANCE_MODES = ['upscale-4x', 'face-restore', 'face-upscale'];
  if (body.enhanceMode && !VALID_ENHANCE_MODES.includes(body.enhanceMode))
    return res.status(400).json({ error: `Invalid enhanceMode "${body.enhanceMode}"` });
  if (body.kind === 'enhance' && !body.initImage)
    return res.status(400).json({ error: 'Enhance requires an uploaded image' });
  if (body.kind !== 'enhance' && !body.prompt?.trim() && !body.presetPrompt)
    return res.status(400).json({ error: 'Prompt or preset required' });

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

// Delete an asset from the gallery — owner-only. Removes media + manifest files.
app.delete('/api/assets/:id', h(async (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const r = deleteAssetById(req.params.id, user.id);
  if (!r.ok) {
    const code = r.reason === 'forbidden' ? 403 : 404;
    return res.status(code).json({ error: r.reason || 'Cannot delete' });
  }
  res.json({ ok: true, id: req.params.id });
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

/* ------------------------------- models ------------------------------- */
// Honest, automated model routing: what real backend actually runs per kind on
// this hardware. The UI shows this so users know the system auto-picks the
// optimal local model regardless of the cosmetic catalog choice.
app.get('/api/models', h(async (_req, res) => {
  const kinds: Array<'image'|'video'|'speak'|'music'|'edit'|'threed'|'vision'|'enhance'|'faceswap'> =
    ['image', 'video', 'speak', 'music', 'edit', 'threed', 'vision', 'enhance', 'faceswap'];
  const routing = Object.fromEntries(
    kinds.map((k) => {
      const r = resolveModel(k);
      return [k, { model: r.model, note: r.note, real: isRealKind(k) }];
    })
  );
  res.json({ routing });
}));

/* ----------------------------- maintenance ---------------------------- */
// Purge non-meaningful assets (placeholders, test junk, orphans) so the gallery
// shows only genuine successful generations. Local-only admin action.
app.post('/api/admin/cleanup', h(async (req, res) => {
  // Destructive. Require the admin token via HEADER only (never query-string, so
  // it can't leak into access logs/history). Constant-time compare. If no token
  // is configured the route is disabled rather than open.
  if (!config.adminToken) return res.status(503).json({ error: 'Admin disabled (no ADMIN_TOKEN)' });
  const provided = req.get('x-admin-token') || '';
  const a = Buffer.from(provided);
  const b = Buffer.from(config.adminToken);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return res.status(403).json({ error: 'Admin token required' });
  }
  const report = purgeNonsenseAssets();
  const orphanFiles = pruneOrphanFiles();
  res.json({ ...report, orphanFiles });
}));

/* ------------------------------- errors ------------------------------- */
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[error]', err.message);
  res.status(500).json({ error: err.message || 'Internal error' });
});

export { app };

if (process.env.NODE_ENV !== 'test') {
  const server = app.listen(config.port, () => {
    console.log(`[bff] http://localhost:${config.port}  engine=${config.genEngine}  gateway=${config.gatewayUrl}`);
  });

  // Resilience: a single bad request or a flaky background job must never take
  // the whole server down. Log and keep serving — DB writes are atomic
  // (tmp + rename), so in-flight state isn't corrupted by surviving a throw.
  process.on('unhandledRejection', (reason) => {
    console.error('[unhandledRejection]', reason instanceof Error ? reason.message : reason);
  });
  process.on('uncaughtException', (err) => {
    console.error('[uncaughtException]', err?.message || err);
  });

  // Graceful shutdown — flush any debounced DB write before exiting.
  const shutdown = (sig: string) => {
    console.log(`[bff] ${sig} — flushing DB and closing`);
    try { db.flushNow(); } catch { /* best effort */ }
    server.close(() => process.exit(0));
    // Hard cap so a hung connection can't block exit forever.
    setTimeout(() => process.exit(0), 3000).unref();
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}
