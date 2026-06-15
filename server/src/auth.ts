import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';
import { db, type User } from './db.js';

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const test = scryptSync(password, salt, 64);
  const ref = Buffer.from(hash, 'hex');
  return test.length === ref.length && timingSafeEqual(test, ref);
}

export function newToken(): string {
  return randomUUID().replace(/-/g, '') + randomBytes(8).toString('hex');
}

export function bearer(req: Request): string | null {
  const h = req.headers.authorization;
  if (!h?.startsWith('Bearer ')) return null;
  return h.slice(7);
}

export function currentUser(req: Request): User | undefined {
  const token = bearer(req);
  return token ? db.userByToken(token) : undefined;
}

/** Public-safe projection of a user (no password hash). */
export function publicUser(u: User) {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    credits: u.credits,
    plan: u.plan,
    avatarHue: u.avatarHue,
  };
}
