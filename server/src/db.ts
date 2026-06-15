// Tiny zero-dependency JSON store with atomic writes. Holds users, assets, tokens.
// Good enough for a local clone; swap for PostgreSQL later (schema mirrors this).
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync } from 'node:fs';
import { resolve } from 'node:path';
import { config } from './config.js';

export type Plan = 'free' | 'basic' | 'pro' | 'ultimate';
export type Kind = 'image' | 'video' | 'speak';

export interface User {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  credits: number;
  plan: Plan;
  avatarHue: number;
  createdAt: number;
}

export interface Asset {
  id: string;
  ownerId: string;
  ownerName: string;
  kind: Kind;
  prompt: string;
  model: string;
  preset?: string;
  url: string;
  poster?: string;
  width: number;
  height: number;
  likes: number;
  likedBy: string[];
  createdAt: number;
}

interface Schema {
  users: User[];
  assets: Asset[];
  tokens: Record<string, string>; // token -> userId
  seeded: boolean;
}

const DB_PATH = resolve(config.dataDir, 'db.json');
const empty: Schema = { users: [], assets: [], tokens: {}, seeded: false };

function load(): Schema {
  if (!existsSync(config.dataDir)) mkdirSync(config.dataDir, { recursive: true });
  if (!existsSync(config.mediaDir)) mkdirSync(config.mediaDir, { recursive: true });
  if (!existsSync(DB_PATH)) return { ...empty };
  try {
    return { ...empty, ...JSON.parse(readFileSync(DB_PATH, 'utf8')) };
  } catch {
    return { ...empty };
  }
}

let state: Schema = load();
let writeTimer: NodeJS.Timeout | null = null;

function flush() {
  const tmp = DB_PATH + '.tmp';
  writeFileSync(tmp, JSON.stringify(state, null, 2));
  renameSync(tmp, DB_PATH);
}

/** Debounced persistence — coalesces bursts of writes. */
function persist() {
  if (writeTimer) clearTimeout(writeTimer);
  writeTimer = setTimeout(flush, 120);
}

export const db = {
  get state() {
    return state;
  },
  save: persist,
  flushNow: flush,

  // users
  findUserByEmail(email: string) {
    return state.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
  },
  findUserById(id: string) {
    return state.users.find((u) => u.id === id);
  },
  addUser(u: User) {
    state.users.push(u);
    persist();
    return u;
  },

  // tokens
  setToken(token: string, userId: string) {
    state.tokens[token] = userId;
    persist();
  },
  userByToken(token: string) {
    const id = state.tokens[token];
    return id ? this.findUserById(id) : undefined;
  },
  revokeToken(token: string) {
    delete state.tokens[token];
    persist();
  },

  // assets
  addAsset(a: Asset) {
    state.assets.unshift(a);
    persist();
    return a;
  },
  findAsset(id: string) {
    return state.assets.find((a) => a.id === id);
  },
  communityAssets() {
    // public feed = all assets, newest first
    return state.assets;
  },
  userAssets(userId: string) {
    return state.assets.filter((a) => a.ownerId === userId);
  },
};
