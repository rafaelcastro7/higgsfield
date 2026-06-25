import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { config } from '../config.js';
import { db, type Asset } from '../db.js';
import { deleteAssetById, pruneOrphanFiles, purgeNonsenseAssets } from '../maintenance.js';

const touched = new Set<string>();
let snapshot: Asset[] = [];

function mediaPath(name: string) {
  const p = resolve(config.mediaDir, name);
  touched.add(p);
  return p;
}

function writeMedia(name: string, content = 'unit') {
  mkdirSync(config.mediaDir, { recursive: true });
  const p = mediaPath(name);
  writeFileSync(p, content);
  return p;
}

function asset(overrides: Partial<Asset>): Asset {
  return {
    id: `as_unit_${Math.random().toString(36).slice(2)}`,
    ownerId: 'owner',
    ownerName: 'Owner',
    kind: 'image',
    prompt: 'meaningful prompt',
    model: 'RealVisXL V5.0',
    url: '/media/unit.png',
    width: 64,
    height: 64,
    likes: 0,
    likedBy: [],
    createdAt: Date.now(),
    ...overrides,
  };
}

beforeEach(() => {
  snapshot = db.state.assets.slice();
  touched.clear();
  mkdirSync(config.mediaDir, { recursive: true });
});

afterEach(() => {
  db.state.assets = snapshot;
  for (const file of touched) {
    if (existsSync(file)) {
      try { rmSync(file); } catch { /* best effort */ }
    }
  }
  db.flushNow();
});

describe('deleteAssetById', () => {
  it('deletes an owned asset plus its media and manifest files', () => {
    writeMedia('unit-delete.png');
    writeMedia('unit-delete.json', '{}');
    const a = asset({
      id: 'as_unit_delete',
      url: '/media/unit-delete.png',
      manifestUrl: '/media/unit-delete.json',
    });
    db.state.assets = [a];

    const res = deleteAssetById(a.id, 'owner');
    expect(res).toEqual({ ok: true });
    expect(db.findAsset(a.id)).toBeUndefined();
    expect(existsSync(resolve(config.mediaDir, 'unit-delete.png'))).toBe(false);
    expect(existsSync(resolve(config.mediaDir, 'unit-delete.json'))).toBe(false);
  });

  it('forbids non-owners and preserves files', () => {
    writeMedia('unit-forbidden.png');
    const a = asset({ id: 'as_unit_forbidden', url: '/media/unit-forbidden.png' });
    db.state.assets = [a];

    const res = deleteAssetById(a.id, 'someone-else');
    expect(res).toEqual({ ok: false, reason: 'forbidden' });
    expect(db.findAsset(a.id)).toBeTruthy();
    expect(existsSync(resolve(config.mediaDir, 'unit-forbidden.png'))).toBe(true);
  });

  it('does not remove a media file still referenced by another asset', () => {
    writeMedia('unit-shared.png');
    const first = asset({ id: 'as_unit_shared_1', url: '/media/unit-shared.png' });
    const second = asset({ id: 'as_unit_shared_2', ownerId: 'other', url: '/media/unit-shared.png' });
    db.state.assets = [first, second];

    const res = deleteAssetById(first.id, 'owner');
    expect(res.ok).toBe(true);
    expect(db.findAsset(first.id)).toBeUndefined();
    expect(db.findAsset(second.id)).toBeTruthy();
    expect(existsSync(resolve(config.mediaDir, 'unit-shared.png'))).toBe(true);
  });
});

describe('purgeNonsenseAssets', () => {
  it('keeps real on-disk media and drops placeholders or test prompts', () => {
    writeMedia('unit-real.png');
    writeMedia('unit-placeholder.svg', '<svg></svg>');
    db.state.assets = [
      asset({ id: 'as_unit_real', url: '/media/unit-real.png', prompt: 'finished portrait' }),
      asset({ id: 'as_unit_svg', url: '/media/unit-placeholder.svg' }),
      asset({ id: 'as_unit_test', url: '/media/unit-real.png', prompt: 'e2e test prompt' }),
    ];

    const report = purgeNonsenseAssets();
    expect(report.before).toBe(3);
    expect(report.kept).toBe(1);
    expect(report.removedAssets).toBe(2);
    expect(db.state.assets.map((a) => a.id)).toEqual(['as_unit_real']);
  });
});

describe('pruneOrphanFiles', () => {
  it('removes only known generation artifacts that are not referenced', () => {
    writeMedia('as_unit_orphan.json', '{}');
    writeMedia('fail_unit_orphan.json', '{}');
    writeMedia('unit_orphan.svg', '<svg></svg>');
    writeMedia('keep-user-file.png', 'png');
    db.state.assets = [];

    const removed = pruneOrphanFiles();
    expect(removed).toBeGreaterThanOrEqual(3);
    expect(existsSync(resolve(config.mediaDir, 'as_unit_orphan.json'))).toBe(false);
    expect(existsSync(resolve(config.mediaDir, 'fail_unit_orphan.json'))).toBe(false);
    expect(existsSync(resolve(config.mediaDir, 'unit_orphan.svg'))).toBe(false);
    expect(existsSync(resolve(config.mediaDir, 'keep-user-file.png'))).toBe(true);
  });
});
