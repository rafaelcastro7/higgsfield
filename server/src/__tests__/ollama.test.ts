import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { enhancePrompt } from '../ollama.js';
import * as engines from '../engines.js';

describe('enhancePrompt Router', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('returns raw prompt if empty or whitespace', async () => {
    const res = await enhancePrompt('   ');
    expect(res).toBe('   ');
  });

  it('routes to GPU model (default) when GPU is NOT busy', async () => {
    // Mock isGpuBusy to return false
    vi.spyOn(engines, 'isGpuBusy').mockReturnValue(false);

    // Mock fetch to simulate Ollama response
    const mockResponse = {
      ok: true,
      json: async () => ({ message: { content: 'Enhanced GPU Prompt' } }),
    };
    global.fetch = vi.fn().mockResolvedValue(mockResponse);

    const res = await enhancePrompt('dog');
    expect(res).toBe('Enhanced GPU Prompt');
    
    // Check that it was called with default model and keep_alive: 30
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/chat'),
      expect.objectContaining({
        body: expect.stringContaining('"model":"gemma4-fast:latest"'),
      })
    );
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/chat'),
      expect.objectContaining({
        body: expect.stringContaining('"keep_alive":30'),
      })
    );
  });

  it('routes to CPU model (light) when GPU IS busy', async () => {
    // Mock isGpuBusy to return true
    vi.spyOn(engines, 'isGpuBusy').mockReturnValue(true);

    const mockResponse = {
      ok: true,
      json: async () => ({ message: { content: 'Enhanced CPU Prompt' } }),
    };
    global.fetch = vi.fn().mockResolvedValue(mockResponse);

    const res = await enhancePrompt('cat');
    expect(res).toBe('Enhanced CPU Prompt');

    // Check that it was called with CPU model and thread limit
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/chat'),
      expect.objectContaining({
        body: expect.stringContaining('"model":"qwen2.5:1.5b"'),
      })
    );
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/chat'),
      expect.objectContaining({
        body: expect.stringContaining('"num_thread":4'),
      })
    );
  });

  it('falls back to default model if CPU model fails (e.g. not downloaded)', async () => {
    vi.spyOn(engines, 'isGpuBusy').mockReturnValue(true);

    // First call (CPU model) returns error, second call (GPU model) succeeds
    global.fetch = vi.fn()
      .mockResolvedValueOnce({ ok: false })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ message: { content: 'Fallback Success' } }),
      });

    const res = await enhancePrompt('bird');
    expect(res).toBe('Fallback Success');
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });

  it('attempts OpenRouter cloud routing if API key is present', async () => {
    process.env.OPENROUTER_API_KEY = 'test-key';

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ choices: [{ message: { content: 'Cloud Enhanced' } }] }),
    });

    const res = await enhancePrompt('lion');
    expect(res).toBe('Cloud Enhanced');
    expect(global.fetch).toHaveBeenCalledWith(
      'https://openrouter.ai/api/v1/chat/completions',
      expect.any(Object)
    );

    delete process.env.OPENROUTER_API_KEY;
  });
});
