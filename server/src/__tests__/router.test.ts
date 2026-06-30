import { describe, it, expect } from 'vitest';
import { resolveModel, isRealKind, REAL_KINDS } from '../router.js';
import { isMeaningfulAsset } from '../maintenance.js';
import type { Asset, Kind } from '../db.js';

describe('model router', () => {
  const kinds: Kind[] = ['image', 'video', 'speak', 'music', 'edit', 'threed', 'vision', 'enhance', 'faceswap'];

  it('resolves every kind to a real engine + honest label', () => {
    for (const k of kinds) {
      const r = resolveModel(k);
      expect(r.engine).toBeTruthy();
      expect(r.model).toBeTruthy();
      expect(r.note).toBeTruthy();
    }
  });

  it('routes image to a quality SDXL model and video to LTX (optimal on this hardware)', () => {
    expect(resolveModel('image').engine).toBe('realvis-xl');
    expect(resolveModel('image').model).toMatch(/RealVis/i);
    expect(resolveModel('video').model).toMatch(/LTX/i);
  });

  it('ignores cosmetic model picks but records the request in the note', () => {
    const r = resolveModel('image', 'FLUX.1 dev');
    expect(r.engine).toBe('realvis-xl'); // still the optimal backend
    expect(r.note).toMatch(/requested "FLUX\.1 dev"/);
  });

  it('marks all 9 kinds as real backends (including enhance)', () => {
    expect(isRealKind('music')).toBe(true);
    expect(isRealKind('enhance')).toBe(true);
    expect(isRealKind('image')).toBe(true);
    expect(resolveModel('music').model).toMatch(/Stable Audio/i);
    expect(resolveModel('enhance').model).toMatch(/Real-ESRGAN/i);
    expect(REAL_KINDS).toContain('music');
    expect(REAL_KINDS).toContain('enhance');
  });
});

describe('gallery maintenance — isMeaningfulAsset', () => {
  const base: Asset = {
    id: 'a', ownerId: 'u', ownerName: 'n', kind: 'image',
    prompt: 'a lighthouse at sunset', model: 'SDXL-Turbo',
    url: '/media/x.png', width: 512, height: 512, likes: 0, likedBy: [], createdAt: 0,
  };

  it('rejects placeholder SVGs', () => {
    expect(isMeaningfulAsset({ ...base, url: '/media/x.svg' })).toBe(false);
  });

  it('rejects placeholder/fallback model labels', () => {
    expect(isMeaningfulAsset({ ...base, model: 'Placeholder (fallback)' })).toBe(false);
  });

  it('rejects throwaway test prompts', () => {
    expect(isMeaningfulAsset({ ...base, prompt: 'e2e dolly shot at sunrise' })).toBe(false);
    expect(isMeaningfulAsset({ ...base, prompt: 'test prompt for image' })).toBe(false);
  });

  // Real media files only exist in the live data dir, not the test temp dir, so
  // a real-looking asset is rejected here purely because the file is absent —
  // which confirms the on-disk existence guard works.
  it('rejects assets whose media file is missing on disk', () => {
    expect(isMeaningfulAsset(base)).toBe(false);
  });
});
