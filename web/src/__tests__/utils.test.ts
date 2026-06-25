import { describe, it, expect } from 'vitest';
import { cn, formatCredits, seedRand } from '@/lib/utils';

describe('cn (className combiner)', () => {
  it('merges simple classes', () => {
    expect(cn('a', 'b')).toBe('a b');
  });

  it('handles conditional falsy values', () => {
    expect(cn('a', false && 'b', null, undefined, 'c')).toBe('a c');
  });

  it('deduplicates Tailwind conflicts (last wins)', () => {
    // tailwind-merge resolves p-2 vs p-4 — last one wins
    expect(cn('p-2', 'p-4')).toBe('p-4');
  });

  it('handles object syntax', () => {
    expect(cn({ 'text-red-500': true, 'text-blue-500': false })).toBe('text-red-500');
  });

  it('returns empty string for all falsy', () => {
    expect(cn(false, null, undefined)).toBe('');
  });
});

describe('formatCredits', () => {
  it('formats zero', () => {
    expect(formatCredits(0)).toBe('0');
  });

  it('formats small numbers without separator', () => {
    expect(formatCredits(50)).toBe('50');
  });

  it('formats thousands with comma separator', () => {
    expect(formatCredits(9999)).toBe('9,999');
  });

  it('formats large numbers', () => {
    expect(formatCredits(1000000)).toBe('1,000,000');
  });
});

describe('seedRand', () => {
  it('returns a function', () => {
    expect(typeof seedRand('any')).toBe('function');
  });

  it('produces values in [0, 1)', () => {
    const rand = seedRand('test');
    for (let i = 0; i < 100; i++) {
      const v = rand();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('is deterministic — same seed produces same sequence', () => {
    const r1 = seedRand('stable-seed');
    const r2 = seedRand('stable-seed');
    const s1 = Array.from({ length: 10 }, () => r1());
    const s2 = Array.from({ length: 10 }, () => r2());
    expect(s1).toEqual(s2);
  });

  it('different seeds produce different sequences', () => {
    const r1 = seedRand('alpha');
    const r2 = seedRand('beta');
    const s1 = Array.from({ length: 5 }, () => r1());
    const s2 = Array.from({ length: 5 }, () => r2());
    expect(s1).not.toEqual(s2);
  });

  it('the sequence advances on each call (not stuck)', () => {
    const rand = seedRand('advance-test');
    const v1 = rand();
    const v2 = rand();
    const v3 = rand();
    expect(new Set([v1, v2, v3]).size).toBeGreaterThan(1);
  });

  it('works with an empty seed', () => {
    const rand = seedRand('');
    expect(() => rand()).not.toThrow();
  });
});
