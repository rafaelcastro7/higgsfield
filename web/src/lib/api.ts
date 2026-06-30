// Thin client for the BFF (Express :8787, proxied at /api in dev).
import type { GenKind } from '@/data/catalog';

export interface User {
  id: string;
  email: string;
  name: string;
  credits: number;
  plan: 'free' | 'basic' | 'pro' | 'ultimate';
  avatarHue: number;
}

export interface Asset {
  id: string;
  ownerId: string;
  ownerName: string;
  kind: GenKind;
  prompt: string;
  model: string;
  preset?: string;
  url: string; // /media/...
  poster?: string;
  width: number;
  height: number;
  likes: number;
  liked?: boolean;
  createdAt: number;
  status?: 'queued' | 'running' | 'done' | 'error';
  manifestUrl?: string; // /media/<id>.json — full workflow record
}

export interface JobResult {
  id: string;
  status: 'queued' | 'running' | 'done' | 'error';
  asset?: Asset;
  error?: string;
  progress?: number;
}

const TOKEN_KEY = 'hf_token';

export function getToken(): string | null {
  return sessionStorage.getItem(TOKEN_KEY);
}
export function setToken(t: string | null) {
  if (t) sessionStorage.setItem(TOKEN_KEY, t);
  else sessionStorage.removeItem(TOKEN_KEY);
}

async function req<T>(path: string, opts: RequestInit = {}): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  try {
    const token = getToken();
    const res = await fetch(`/api${path}`, {
      ...opts,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(opts.headers || {}),
      },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error((data as { error?: string }).error || `HTTP ${res.status}`);
    return data as T;
  } finally {
    clearTimeout(timeout);
  }
}

export const api = {
  // auth
  signup: (email: string, password: string, name: string) =>
    req<{ token: string; user: User }>('/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ email, password, name }),
    }),
  login: (email: string, password: string) =>
    req<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  me: () => req<{ user: User }>('/auth/me'),
  guest: () => req<{ token: string; user: User }>('/auth/guest', { method: 'POST' }),

  // generation
  generate: (payload: {
    kind: GenKind;
    prompt: string;
    model: string;
    presetId?: string;
    presetPrompt?: string;
    negative?: string;
    width?: number;
    height?: number;
    seed?: number;
    initImage?: string; // base64 (no data: prefix) for img2vid / speak
    sourceImage?: string; // base64 (no data: prefix) source face for faceswap
    enhance?: boolean;
    editMode?: 'img2img' | 'ipadapter' | 'controlnet-canny' | 'controlnet-depth' | 'controlnet-pose';
    enhanceMode?: 'upscale-4x' | 'face-restore' | 'face-upscale';
  }) => req<{ jobId: string }>('/generate', { method: 'POST', body: JSON.stringify(payload) }),

  job: (id: string) => req<JobResult>(`/jobs/${id}`),

  // galleries
  community: (cursor = 0) =>
    req<{ items: Asset[]; next: number | null }>(`/community?cursor=${cursor}`),
  library: () => req<{ items: Asset[] }>('/me/library'),
  like: (id: string) => req<{ likes: number; liked: boolean }>(`/assets/${id}/like`, { method: 'POST' }),
  deleteAsset: (id: string) => req<{ ok: boolean; id: string }>(`/assets/${id}`, { method: 'DELETE' }),

  // ops
  health: () => req<{ ok: boolean; gateway: boolean; comfyUp: boolean }>('/health'),
  models: () => req<{ routing: Record<string, { model: string; note: string; real: boolean }> }>('/models'),
};

/** Poll a job until terminal state. Calls onTick with each status. */
export async function pollJob(
  id: string,
  onTick: (j: JobResult) => void,
  { intervalMs = 1500, timeoutMs = 600000 }: { intervalMs?: number; timeoutMs?: number } = {}
): Promise<JobResult> {
  const deadline = Date.now() + timeoutMs;
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const j = await api.job(id);
    onTick(j);
    if (j.status === 'done' || j.status === 'error') return j;
    if (Date.now() > deadline) return { id, status: 'error', error: 'timeout' };
    await new Promise((r) => setTimeout(r, intervalMs));
  }
}
