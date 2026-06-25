import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, getToken, pollJob, setToken } from '@/lib/api';

const originalFetch = global.fetch;

function jsonResponse(body: unknown, ok = true, status = ok ? 200 : 500): Response {
  return {
    ok,
    status,
    json: async () => body,
  } as Response;
}

beforeEach(() => {
  sessionStorage.clear();
  vi.restoreAllMocks();
  global.fetch = vi.fn();
});

afterEach(() => {
  sessionStorage.clear();
  global.fetch = originalFetch;
  vi.useRealTimers();
});

describe('token storage', () => {
  it('sets, reads, and clears the session token', () => {
    setToken('abc');
    expect(getToken()).toBe('abc');
    setToken(null);
    expect(getToken()).toBeNull();
  });
});

describe('api client', () => {
  it('sends JSON requests through the /api proxy with auth headers', async () => {
    setToken('secret');
    vi.mocked(global.fetch).mockResolvedValue(jsonResponse({ routing: {} }));

    await api.models();

    expect(global.fetch).toHaveBeenCalledWith('/api/models', expect.objectContaining({
      headers: expect.objectContaining({
        'Content-Type': 'application/json',
        Authorization: 'Bearer secret',
      }),
    }));
  });

  it('throws backend error messages', async () => {
    vi.mocked(global.fetch).mockResolvedValue(jsonResponse({ error: 'No credits' }, false, 402));
    await expect(api.generate({ kind: 'image', prompt: 'x', model: 'auto' })).rejects.toThrow('No credits');
  });
});

describe('pollJob', () => {
  it('polls until a terminal job state', async () => {
    vi.useFakeTimers();
    const onTick = vi.fn();
    const jobSpy = vi.spyOn(api, 'job')
      .mockResolvedValueOnce({ id: 'j1', status: 'running' })
      .mockResolvedValueOnce({ id: 'j1', status: 'done', asset: undefined });

    const resultPromise = pollJob('j1', onTick, { intervalMs: 10, timeoutMs: 1000 });
    await vi.advanceTimersByTimeAsync(10);
    const result = await resultPromise;

    expect(result.status).toBe('done');
    expect(jobSpy).toHaveBeenCalledTimes(2);
    expect(onTick).toHaveBeenCalledTimes(2);
  });
});
