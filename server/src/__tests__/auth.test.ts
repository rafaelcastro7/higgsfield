import { describe, it, expect } from 'vitest';
import { hashPassword, verifyPassword, newToken } from '../auth.js';

describe('hashPassword', () => {
  it('returns salt:hash format', () => {
    const h = hashPassword('password123');
    expect(h).toMatch(/^[a-f0-9]+:[a-f0-9]+$/);
  });

  it('each call produces a different hash (unique salt)', () => {
    const h1 = hashPassword('same');
    const h2 = hashPassword('same');
    expect(h1).not.toBe(h2);
  });
});

describe('verifyPassword', () => {
  it('accepts the correct password', () => {
    const hash = hashPassword('correct_pass');
    expect(verifyPassword('correct_pass', hash)).toBe(true);
  });

  it('rejects a wrong password', () => {
    const hash = hashPassword('correct_pass');
    expect(verifyPassword('wrong_pass', hash)).toBe(false);
  });

  it('rejects an empty stored hash', () => {
    expect(verifyPassword('anything', '')).toBe(false);
  });

  it('rejects a malformed stored hash (no colon)', () => {
    expect(verifyPassword('anything', 'notahash')).toBe(false);
  });
});

describe('newToken', () => {
  it('generates a non-empty string', () => {
    expect(newToken().length).toBeGreaterThan(16);
  });

  it('generates unique tokens', () => {
    const tokens = new Set(Array.from({ length: 20 }, () => newToken()));
    expect(tokens.size).toBe(20);
  });
});
