import { describe, it, expect } from 'vitest';
import { COSTS } from '../config.js';

const ALL_KINDS = ['image', 'video', 'speak', 'music', 'edit', 'threed', 'vision', 'enhance'] as const;

describe('COSTS', () => {
  it('covers exactly 8 kinds', () => {
    expect(Object.keys(COSTS)).toHaveLength(8);
  });

  it.each(ALL_KINDS)('has a positive integer cost for kind "%s"', (kind) => {
    expect(COSTS[kind]).toBeGreaterThan(0);
    expect(Number.isInteger(COSTS[kind])).toBe(true);
  });

  it('video costs more than image (generation is heavier)', () => {
    expect(COSTS.video).toBeGreaterThan(COSTS.image);
  });

  it('3D costs the most', () => {
    const max = Math.max(...Object.values(COSTS));
    expect(COSTS.threed).toBe(max);
  });
});
