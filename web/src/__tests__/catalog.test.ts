/**
 * Catalog integrity tests — verify the model catalog is consistent, complete,
 * and matches the type system. No network or DOM needed.
 */
import { describe, it, expect } from 'vitest';
import {
  IMAGE_MODELS, VIDEO_MODELS, SPEAK_MODELS, MUSIC_MODELS,
  EDIT_MODELS, THREED_MODELS, VISION_MODELS, ENHANCE_MODELS, FACESWAP_MODELS, ALL_MODELS,
  SOUL_PRESETS, MOTION_PRESETS, VIRAL_PRESETS, MUSIC_PRESETS,
  EDIT_PRESETS, THREED_PRESETS, VISION_PRESETS,
  COSTS,
  type GenKind,
} from '@/data/catalog';

const ALL_KINDS: GenKind[] = ['image', 'video', 'speak', 'music', 'edit', 'threed', 'vision', 'enhance', 'faceswap'];

// ─── Model counts ─────────────────────────────────────────────────────────────

describe('model arrays', () => {
  it.each([
    ['IMAGE_MODELS',  IMAGE_MODELS,  5],
    ['VIDEO_MODELS',  VIDEO_MODELS,  4],
    ['SPEAK_MODELS',  SPEAK_MODELS,  2],
    ['MUSIC_MODELS',  MUSIC_MODELS,  2],
    ['EDIT_MODELS',   EDIT_MODELS,   2],
    ['THREED_MODELS', THREED_MODELS, 2],
    ['VISION_MODELS', VISION_MODELS, 2],
  ] as const)('%s has at least %i models', (_name, arr, min) => {
    expect(arr.length).toBeGreaterThanOrEqual(min);
  });

  it('ALL_MODELS is the union of all model arrays', () => {
    const totalExpected =
      IMAGE_MODELS.length + VIDEO_MODELS.length + SPEAK_MODELS.length +
      MUSIC_MODELS.length + EDIT_MODELS.length + THREED_MODELS.length +
      VISION_MODELS.length + ENHANCE_MODELS.length + FACESWAP_MODELS.length;
    expect(ALL_MODELS.length).toBe(totalExpected);
  });
});

// ─── ID uniqueness ────────────────────────────────────────────────────────────

describe('model IDs', () => {
  it('all IDs are unique across the entire catalog', () => {
    const ids = ALL_MODELS.map((m) => m.id);
    const unique = new Set(ids);
    expect(unique.size).toBe(ids.length);
  });

  it('all IDs are non-empty strings', () => {
    for (const m of ALL_MODELS) {
      expect(typeof m.id).toBe('string');
      expect(m.id.length).toBeGreaterThan(0);
    }
  });
});

// ─── Kind assignment ──────────────────────────────────────────────────────────

describe('model kind assignment', () => {
  it('every IMAGE_MODELS entry has kind "image"', () => {
    for (const m of IMAGE_MODELS) expect(m.kind).toBe('image');
  });
  it('every VIDEO_MODELS entry has kind "video"', () => {
    for (const m of VIDEO_MODELS) expect(m.kind).toBe('video');
  });
  it('every SPEAK_MODELS entry has kind "speak"', () => {
    for (const m of SPEAK_MODELS) expect(m.kind).toBe('speak');
  });
  it('every MUSIC_MODELS entry has kind "music"', () => {
    for (const m of MUSIC_MODELS) expect(m.kind).toBe('music');
  });
  it('every EDIT_MODELS entry has kind "edit"', () => {
    for (const m of EDIT_MODELS) expect(m.kind).toBe('edit');
  });
  it('every THREED_MODELS entry has kind "threed"', () => {
    for (const m of THREED_MODELS) expect(m.kind).toBe('threed');
  });
  it('every VISION_MODELS entry has kind "vision"', () => {
    for (const m of VISION_MODELS) expect(m.kind).toBe('vision');
  });
  it('every FACESWAP_MODELS entry has kind "faceswap"', () => {
    for (const m of FACESWAP_MODELS) expect(m.kind).toBe('faceswap');
  });
  it('every ENHANCE_MODELS entry has kind "enhance"', () => {
    for (const m of ENHANCE_MODELS) expect(m.kind).toBe('enhance');
  });

  it('ALL_MODELS covers all 9 kinds', () => {
    const kinds = new Set(ALL_MODELS.map((m) => m.kind));
    for (const k of ALL_KINDS) expect(kinds.has(k)).toBe(true);
  });
});

// ─── Required fields ──────────────────────────────────────────────────────────

describe('model required fields', () => {
  it('every model has a non-empty name', () => {
    for (const m of ALL_MODELS) {
      expect(typeof m.name).toBe('string');
      expect(m.name.length).toBeGreaterThan(0);
    }
  });

  it('every model has a non-empty blurb', () => {
    for (const m of ALL_MODELS) {
      expect(typeof m.blurb).toBe('string');
      expect(m.blurb.length).toBeGreaterThan(0);
    }
  });

  it('every model has a non-empty engine', () => {
    for (const m of ALL_MODELS) {
      expect(typeof m.engine).toBe('string');
      expect(m.engine.length).toBeGreaterThan(0);
    }
  });
});

// ─── Preset integrity ─────────────────────────────────────────────────────────

describe('presets', () => {
  const allPresets = [
    ...SOUL_PRESETS, ...MOTION_PRESETS, ...VIRAL_PRESETS,
    ...MUSIC_PRESETS, ...EDIT_PRESETS, ...THREED_PRESETS, ...VISION_PRESETS,
  ];

  it('all preset IDs are unique within each kind array', () => {
    const groups = [
      SOUL_PRESETS, MOTION_PRESETS, VIRAL_PRESETS,
      MUSIC_PRESETS, EDIT_PRESETS, THREED_PRESETS, VISION_PRESETS,
    ];
    for (const group of groups) {
      const ids = group.map((p) => p.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it('every preset has a non-empty name and prompt', () => {
    for (const p of allPresets) {
      expect(p.name.length).toBeGreaterThan(0);
      expect(p.prompt.length).toBeGreaterThan(0);
    }
  });

  it('every preset has a category', () => {
    for (const p of allPresets) {
      expect(typeof p.category).toBe('string');
      expect(p.category.length).toBeGreaterThan(0);
    }
  });
});

// ─── COSTS ────────────────────────────────────────────────────────────────────

describe('COSTS', () => {
  it('covers all 9 kinds', () => {
    for (const kind of ALL_KINDS) {
      expect(COSTS[kind]).toBeGreaterThan(0);
    }
  });

  it('video costs more than image', () => {
    expect(COSTS.video).toBeGreaterThan(COSTS.image);
  });

  it('threed has the highest cost', () => {
    const max = Math.max(...Object.values(COSTS));
    expect(COSTS.threed).toBe(max);
  });
});
