/**
 * Integration tests for the Express BFF.
 * Uses supertest — no real HTTP server is started; supertest binds a
 * temporary socket internally. The server uses GEN_ENGINE=placeholder
 * so no ComfyUI or Ollama is needed.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';

// Import is deferred so vitest.config env vars are already set
// (DATA_DIR, NODE_ENV=test, GEN_ENGINE=placeholder)
const { app } = await import('../index.js');

async function waitForJob(jobId: string, attempts = 30) {
  let job: {
    status: string;
    asset?: {
      id?: string;
      kind?: string;
      url?: string;
      width?: number;
      height?: number;
      manifestUrl?: string;
    };
    error?: string;
  } = { status: 'queued' };
  for (let i = 0; i < attempts; i++) {
    const r = await request(app).get(`/api/jobs/${jobId}`);
    job = r.body;
    if (job.status === 'done' || job.status === 'error') return job;
    await new Promise((res) => setTimeout(res, 250));
  }
  return job;
}

describe('GET /api/health', () => {
  it('returns ok=true and engine info', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(typeof res.body.engine).toBe('string');
  });
});

describe('GET /api/models', () => {
  it('returns honest routing metadata for every studio kind', async () => {
    const res = await request(app).get('/api/models');
    expect(res.status).toBe(200);
    const expected = ['image', 'video', 'speak', 'music', 'edit', 'threed', 'vision', 'enhance', 'faceswap'];
    for (const kind of expected) {
      expect(res.body.routing[kind]).toEqual(expect.objectContaining({
        model: expect.any(String),
        note: expect.any(String),
        real: true,
      }));
    }
    expect(res.body.routing.enhance.model).toMatch(/Real-ESRGAN/i);
  });
});

describe('POST /api/auth/guest', () => {
  it('creates a guest session with high credits and ultimate plan', async () => {
    const res = await request(app).post('/api/auth/guest');
    expect(res.status).toBe(200);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.email).toBe('guest@local');
    expect(res.body.user.credits).toBeGreaterThan(0); // may vary after live generation runs
    expect(res.body.user.plan).toBe('ultimate');
  });

  it('is idempotent — second call returns the same user', async () => {
    const r1 = await request(app).post('/api/auth/guest');
    const r2 = await request(app).post('/api/auth/guest');
    expect(r1.body.user.email).toBe(r2.body.user.email);
    expect(r1.body.user.id).toBe(r2.body.user.id);
  });
});

describe('POST /api/auth/signup + login', () => {
  const email = `test_${Date.now()}@example.com`;
  const password = 'test1234';
  let signupToken: string;

  it('signs up a new user', async () => {
    const res = await request(app).post('/api/auth/signup').send({ email, password, name: 'Test User' });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.email).toBe(email);
    signupToken = res.body.token;
  });

  it('rejects duplicate signup', async () => {
    const res = await request(app).post('/api/auth/signup').send({ email, password, name: 'Dup' });
    expect(res.status).toBe(409);
  });

  it('logs in with correct credentials', async () => {
    const res = await request(app).post('/api/auth/login').send({ email, password });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeTruthy();
  });

  it('rejects wrong password', async () => {
    const res = await request(app).post('/api/auth/login').send({ email, password: 'wrong' });
    expect(res.status).toBe(401);
  });

  it('GET /api/auth/me returns user with valid token', async () => {
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${signupToken}`);
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(email);
  });
});

describe('GET /api/community', () => {
  it('returns seeded assets (first page)', async () => {
    const res = await request(app).get('/api/community');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.items)).toBe(true);
    expect(res.body.items.length).toBeGreaterThan(0);
  });

  it('each asset has required fields', async () => {
    const res = await request(app).get('/api/community');
    const item = res.body.items[0];
    expect(item).toHaveProperty('id');
    expect(item).toHaveProperty('kind');
    expect(item).toHaveProperty('prompt');
    expect(item).toHaveProperty('model');
    expect(item).toHaveProperty('url');
    expect(item).toHaveProperty('likes');
  });

  it('seeded assets cover all 9 kinds (across all pages)', async () => {
    const allItems: { kind: string }[] = [];
    let cursor: number | null = 0;
    while (cursor !== null) {
      const res = await request(app).get(`/api/community?cursor=${cursor}`);
      allItems.push(...res.body.items);
      cursor = res.body.next ?? null;
    }
    const kinds = new Set<string>(allItems.map((a) => a.kind));
    const expected = ['image', 'video', 'speak', 'music', 'edit', 'threed', 'vision', 'enhance', 'faceswap'];
    for (const k of expected) {
      expect(kinds.has(k)).toBe(true);
    }
  });
});

describe('GET /api/me/library', () => {
  it('requires authentication', async () => {
    const res = await request(app).get('/api/me/library');
    expect(res.status).toBe(401);
  });
});

describe('POST /api/generate', () => {
  let guestToken: string;

  beforeAll(async () => {
    const res = await request(app).post('/api/auth/guest');
    guestToken = res.body.token;
  });

  it('requires authentication', async () => {
    const res = await request(app).post('/api/generate').send({ kind: 'image', prompt: 'test', model: 'FLUX.1 dev' });
    expect(res.status).toBe(401);
  });

  it('rejects invalid kind', async () => {
    const res = await request(app)
      .post('/api/generate')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({ kind: 'invalid', prompt: 'test', model: 'FLUX.1 dev' });
    expect(res.status).toBe(400);
  });

  it('rejects vision without an image', async () => {
    const res = await request(app)
      .post('/api/generate')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({ kind: 'vision', prompt: 'describe this', model: 'Qwen2.5-VL 7B' });
    expect(res.status).toBe(400);
  });

  it('rejects invalid editMode', async () => {
    const res = await request(app)
      .post('/api/generate')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({ kind: 'edit', prompt: 'test', model: 'auto', initImage: 'aGVsbG8=', editMode: 'bad-mode' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/editMode/i);
  });

  it.each([
    'ipadapter',
    'controlnet-canny',
    'controlnet-depth',
    'controlnet-pose',
  ] as const)(
    'accepts editMode="%s" and completes the job (placeholder engine)',
    async (editMode) => {
      const genRes = await request(app)
        .post('/api/generate')
        .set('Authorization', `Bearer ${guestToken}`)
        .send({ kind: 'edit', prompt: 'test edit', model: 'auto', initImage: 'aGVsbG8=', editMode, width: 512, height: 512 });
      expect(genRes.status).toBe(200);
      const { jobId } = genRes.body;
      let job: { status: string; asset?: { kind?: string } };
      for (let i = 0; i < 20; i++) {
        const r = await request(app).get(`/api/jobs/${jobId}`);
        job = r.body;
        if (job.status === 'done' || job.status === 'error') break;
        await new Promise((r) => setTimeout(r, 300));
      }
      expect(job!.status).toBe('done');
      expect(job!.asset?.kind).toBe('edit');
    }
  );

  it('rejects enhance without initImage', async () => {
    const res = await request(app)
      .post('/api/generate')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({ kind: 'enhance', prompt: '', model: 'esrgan-4x' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/enhance.*image|image.*required/i);
  });

  it('rejects invalid enhanceMode', async () => {
    const res = await request(app)
      .post('/api/generate')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({ kind: 'enhance', prompt: '', model: 'esrgan-4x', initImage: 'aGVsbG8=', enhanceMode: 'bad-mode' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/enhanceMode/i);
  });

  it('rejects faceswap without target image (initImage)', async () => {
    const res = await request(app)
      .post('/api/generate')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({ kind: 'faceswap', prompt: '', model: 'ReActor', sourceImage: 'd29ybGQ=' });
    expect(res.status).toBe(400);
  });

  it('rejects faceswap without source face (sourceImage)', async () => {
    const res = await request(app)
      .post('/api/generate')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({ kind: 'faceswap', prompt: '', model: 'ReActor', initImage: 'aGVsbG8=' });
    expect(res.status).toBe(400);
  });

  it('rejects faceswap without both images', async () => {
    const res = await request(app)
      .post('/api/generate')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({ kind: 'faceswap', prompt: '', model: 'ReActor' });
    expect(res.status).toBe(400);
  });

  it.each(['upscale-4x', 'face-restore', 'face-upscale'] as const)(
    'accepts enhanceMode="%s" and completes the job (placeholder engine)',
    async (enhanceMode) => {
      const genRes = await request(app)
        .post('/api/generate')
        .set('Authorization', `Bearer ${guestToken}`)
        .send({ kind: 'enhance', prompt: '', model: 'esrgan-4x', initImage: 'aGVsbG8=', enhanceMode });
      expect(genRes.status).toBe(200);
      const { jobId } = genRes.body;
      let job: { status: string; asset?: { kind?: string } };
      for (let i = 0; i < 20; i++) {
        const r = await request(app).get(`/api/jobs/${jobId}`);
        job = r.body;
        if (job.status === 'done' || job.status === 'error') break;
        await new Promise((r) => setTimeout(r, 300));
      }
      expect(job!.status).toBe('done');
      expect(job!.asset?.kind).toBe('enhance');
    }
  );

  it('records enhance output dimensions based on the selected mode', async () => {
    const upscale = await request(app)
      .post('/api/generate')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({
        kind: 'enhance',
        prompt: 'dimension check upscale',
        model: 'Real-ESRGAN 4x',
        initImage: 'aGVsbG8=',
        enhanceMode: 'upscale-4x',
        width: 64,
        height: 48,
      });
    expect(upscale.status).toBe(200);
    const upJob = await waitForJob(upscale.body.jobId);
    expect(upJob.status).toBe('done');
    expect(upJob.asset?.width).toBe(256);
    expect(upJob.asset?.height).toBe(192);

    const restore = await request(app)
      .post('/api/generate')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({
        kind: 'enhance',
        prompt: 'dimension check restore',
        model: 'CodeFormer',
        initImage: 'aGVsbG8=',
        enhanceMode: 'face-restore',
        width: 64,
        height: 48,
      });
    expect(restore.status).toBe(200);
    const restoreJob = await waitForJob(restore.body.jobId);
    expect(restoreJob.status).toBe('done');
    expect(restoreJob.asset?.width).toBe(64);
    expect(restoreJob.asset?.height).toBe(48);
  });

  it.each(['image', 'video', 'speak', 'music', 'edit', 'threed', 'vision', 'enhance', 'faceswap'] as const)(
    'generates a job for kind="%s" and completes as done',
    async (kind) => {
      const payload: Record<string, unknown> = {
        kind,
        prompt: `test prompt for ${kind}`,
        model: 'test-model',
        width: 512,
        height: 512,
      };
      if (kind === 'edit' || kind === 'speak' || kind === 'vision' || kind === 'enhance') {
        payload.initImage = 'aGVsbG8='; // base64 "hello"
      }
      if (kind === 'faceswap') {
        payload.initImage = 'aGVsbG8='; // target image
        payload.sourceImage = 'd29ybGQ='; // source face
      }

      const genRes = await request(app)
        .post('/api/generate')
        .set('Authorization', `Bearer ${guestToken}`)
        .send(payload);
      expect(genRes.status).toBe(200);
      const { jobId } = genRes.body;
      expect(jobId).toBeTruthy();

      // Poll until terminal
      let job: { status: string; asset?: { url: string; kind?: string } };
      for (let i = 0; i < 20; i++) {
        const r = await request(app).get(`/api/jobs/${jobId}`);
        job = r.body;
        if (job.status === 'done' || job.status === 'error') break;
        await new Promise((r) => setTimeout(r, 300));
      }
      expect(job!.status).toBe('done');
      expect(job!.asset?.url).toBeTruthy();
      expect(job!.asset?.kind).toBe(kind);
    }
  );

  it('writes a workflow manifest JSON alongside each asset', async () => {
    const { body: { token } } = await request(app).post('/api/auth/guest');
    const genRes = await request(app)
      .post('/api/generate')
      .set('Authorization', `Bearer ${token}`)
      .send({ kind: 'image', prompt: 'manifest test scene', model: 'FLUX.1 dev', width: 256, height: 256, presetId: 'film' });

    const { jobId } = genRes.body;
    let job: { status: string; asset?: { manifestUrl?: string } } = { status: '' };
    for (let i = 0; i < 20; i++) {
      const r = await request(app).get(`/api/jobs/${jobId}`);
      job = r.body;
      if (job.status === 'done' || job.status === 'error') break;
      await new Promise((res) => setTimeout(res, 250));
    }
    expect(job.status).toBe('done');
    const manifestUrl = job.asset?.manifestUrl;
    expect(manifestUrl).toMatch(/^\/media\/as_.*\.json$/);

    // The manifest is served statically and documents the whole workflow.
    const m = await request(app).get(manifestUrl!);
    expect(m.status).toBe(200);
    expect(m.body.version).toBe(1);
    expect(m.body.request.rawPrompt).toBe('manifest test scene');
    expect(m.body.request.model).toBe('FLUX.1 dev');
    expect(m.body.request.presetId).toBe('film');
    expect(m.body.generation.status).toBe('done');
    expect(typeof m.body.generation.durationMs).toBe('number');
    expect(Array.isArray(m.body.events)).toBe(true);
    expect(m.body.events.some((e: { event: string }) => e.event === 'generate-done')).toBe(true);
  });
});

describe('POST /api/admin/cleanup', () => {
  it('rejects without the admin token (security gate)', async () => {
    const res = await request(app).post('/api/admin/cleanup');
    expect(res.status).toBe(403);
  });

  it('rejects a wrong admin token', async () => {
    const res = await request(app).post('/api/admin/cleanup').set('x-admin-token', 'nope');
    expect(res.status).toBe(403);
  });
  // NB: not exercising the success path here — it mutates the shared gallery
  // and would purge fixtures other tests rely on. Covered by live verification.
});

describe('DELETE /api/assets/:id', () => {
  it('requires auth', async () => {
    const res = await request(app).delete('/api/assets/nope');
    expect(res.status).toBe(401);
  });

  it('owner can delete their generated asset', async () => {
    const { body: { token } } = await request(app).post('/api/auth/guest');
    // generate something owned by guest
    const gen = await request(app).post('/api/generate')
      .set('Authorization', `Bearer ${token}`)
      .send({ kind: 'image', prompt: 'deletable test asset', model: 'auto', width: 256, height: 256 });
    let job: { status: string; asset?: { id: string } } = { status: '' };
    for (let i = 0; i < 20; i++) {
      const r = await request(app).get(`/api/jobs/${gen.body.jobId}`);
      job = r.body;
      if (job.status === 'done' || job.status === 'error') break;
      await new Promise((res) => setTimeout(res, 250));
    }
    const id = job.asset!.id;
    const del = await request(app).delete(`/api/assets/${id}`).set('Authorization', `Bearer ${token}`);
    expect(del.status).toBe(200);
    expect(del.body.ok).toBe(true);
    // gone from library
    const lib = await request(app).get('/api/me/library').set('Authorization', `Bearer ${token}`);
    expect(lib.body.items.find((a: { id: string }) => a.id === id)).toBeUndefined();
  });

  it('prevents another user from deleting someone else asset', async () => {
    const { body: { token: ownerToken } } = await request(app).post('/api/auth/guest');
    const gen = await request(app).post('/api/generate')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ kind: 'image', prompt: 'owner only asset', model: 'auto', width: 256, height: 256 });
    const job = await waitForJob(gen.body.jobId);
    expect(job.status).toBe('done');

    const email = `other_${Date.now()}@example.com`;
    const other = await request(app).post('/api/auth/signup')
      .send({ email, password: 'test1234', name: 'Other User' });
    expect(other.status).toBe(200);

    const forbidden = await request(app)
      .delete(`/api/assets/${job.asset!.id}`)
      .set('Authorization', `Bearer ${other.body.token}`);
    expect(forbidden.status).toBe(403);

    const ownerCleanup = await request(app)
      .delete(`/api/assets/${job.asset!.id}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(ownerCleanup.status).toBe(200);
  });

  it('returns 404 for a missing asset', async () => {
    const { body: { token } } = await request(app).post('/api/auth/guest');
    const res = await request(app).delete('/api/assets/does-not-exist').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(404);
  });
});

describe('POST /api/assets/:id/like', () => {
  it('returns 404 for a missing asset', async () => {
    const { body: { token } } = await request(app).post('/api/auth/guest');
    const res = await request(app)
      .post('/api/assets/no-such-asset/like')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(404);
  });

  it('toggles like on a community asset', async () => {
    const { body: { token } } = await request(app).post('/api/auth/guest');
    const { body: { items } } = await request(app).get('/api/community');
    const assetId = items[0].id;
    const initialLikes = items[0].likes;

    const r1 = await request(app)
      .post(`/api/assets/${assetId}/like`)
      .set('Authorization', `Bearer ${token}`);
    expect(r1.status).toBe(200);
    expect(r1.body.liked).toBe(true);
    expect(r1.body.likes).toBe(initialLikes + 1);

    // Toggle off
    const r2 = await request(app)
      .post(`/api/assets/${assetId}/like`)
      .set('Authorization', `Bearer ${token}`);
    expect(r2.body.liked).toBe(false);
    expect(r2.body.likes).toBe(initialLikes);
  });
});

describe('resilience — generation queue', () => {
  it('processes many concurrent jobs without leaking semaphore slots', async () => {
    const { body: { token } } = await request(app).post('/api/auth/guest');

    // Fire more jobs than the concurrency cap at once. If the semaphore ever
    // failed to release a slot, the queue would deadlock and these would hang.
    const N = 8;
    const submits = await Promise.all(
      Array.from({ length: N }, (_, i) =>
        request(app)
          .post('/api/generate')
          .set('Authorization', `Bearer ${token}`)
          .send({ kind: 'image', prompt: `concurrent ${i}`, model: 'test', width: 256, height: 256 })
      )
    );
    const jobIds = submits.map((r) => r.body.jobId);
    expect(jobIds.every(Boolean)).toBe(true);

    // Every job must reach a terminal state — proves all slots were released.
    const terminal = await Promise.all(
      jobIds.map(async (jobId) => {
        for (let i = 0; i < 40; i++) {
          const r = await request(app).get(`/api/jobs/${jobId}`);
          if (r.body.status === 'done' || r.body.status === 'error') return r.body.status;
          await new Promise((res) => setTimeout(res, 250));
        }
        return 'timeout';
      })
    );
    expect(terminal.every((s) => s === 'done')).toBe(true);
  });
});

/* ───────────────── videoDimensions helper ───────────────── */
import { videoDimensions } from '../engines.js';

describe('videoDimensions', () => {
  it('preserves 9:16 portrait (576×1024) — short side already at MIN_SHORT', () => {
    const { w, h } = videoDimensions(576, 1024);
    expect(w).toBe(576);
    expect(h).toBe(1024);
    expect(w % 32).toBe(0);
    expect(h % 32).toBe(0);
  });

  it('preserves 16:9 landscape (1024×576) — short side already at MIN_SHORT', () => {
    const { w, h } = videoDimensions(1024, 576);
    expect(w).toBe(1024);
    expect(h).toBe(576);
    expect(w % 32).toBe(0);
    expect(h % 32).toBe(0);
  });

  it('upscales small square (512×512) to 576×576', () => {
    const { w, h } = videoDimensions(512, 512);
    expect(w).toBe(576);
    expect(h).toBe(576);
  });

  it('preserves 1:1 square (768×768) as-is', () => {
    const { w, h } = videoDimensions(768, 768);
    expect(w).toBe(768);
    expect(h).toBe(768);
  });

  it('preserves 4:5 portrait (768×960) as-is — already above MIN_SHORT', () => {
    const { w, h } = videoDimensions(768, 960);
    expect(w).toBe(768);
    expect(h).toBe(960);
    expect(w % 32).toBe(0);
    expect(h % 32).toBe(0);
  });

  it('scales down 4K landscape (3840×2160) to 1280×736', () => {
    const { w, h } = videoDimensions(3840, 2160);
    expect(w).toBe(1280);
    expect(h).toBe(736);
    expect(w % 32).toBe(0);
    expect(h % 32).toBe(0);
  });

  it('normalizes extreme portrait (400×2000) to 576×2816 → clamped to 576×1280', () => {
    const { w, h } = videoDimensions(400, 2000);
    expect(h).toBeLessThanOrEqual(1280);
    expect(w % 32).toBe(0);
    expect(h % 32).toBe(0);
  });

  it('never returns sub-256 dimensions', () => {
    const { w, h } = videoDimensions(1, 1);
    expect(w).toBeGreaterThanOrEqual(256);
    expect(h).toBeGreaterThanOrEqual(256);
    expect(w % 32).toBe(0);
    expect(h % 32).toBe(0);
  });

  it('snaps non-32 inputs to 32px boundaries', () => {
    const { w, h } = videoDimensions(700, 700);
    expect(w % 32).toBe(0);
    expect(h % 32).toBe(0);
  });
});
