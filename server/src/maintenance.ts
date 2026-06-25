// Gallery maintenance — purge assets that are not genuine successful generations,
// so the gallery only shows real, meaningful output ("solo pruebas exitosas").
//
// Removed:
//   - placeholder art (SVG, or model labelled as a placeholder/fallback)
//   - throwaway test prompts (e2e/test/manifest/etc.)
//   - assets whose media file is missing on disk (orphans)
// Kept: real PNG/JPG/MP4/WEBM/WAV/MP3 produced by a real engine.
import { existsSync, readdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { config } from './config.js';
import { db, type Asset } from './db.js';

const REAL_MEDIA = /\.(png|jpe?g|mp4|webm|mov|wav|mp3|ogg|m4a|flac)$/i;
const TEST_PROMPT = /\b(e2e|test prompt|manifest test|test scene|test-model|lorem|asdf|qwerty)\b/i;

function mediaFilename(url: string): string | null {
  const m = /\/media\/([^/?#]+)$/.exec(url);
  return m ? m[1] : null;
}

/** True if an asset is a genuine, successful, on-disk real generation. */
export function isMeaningfulAsset(a: Asset): boolean {
  if (!REAL_MEDIA.test(a.url)) return false;                 // placeholder SVG etc.
  if (/placeholder|fallback/i.test(a.model || '')) return false;
  if (TEST_PROMPT.test(a.prompt || '')) return false;        // throwaway test data
  const file = mediaFilename(a.url);
  if (!file) return false;
  return existsSync(resolve(config.mediaDir, file));         // must exist on disk
}

/**
 * Delete a single asset (and its media + manifest files) by id. If ownerId is
 * given, only the owner may delete it. Returns true if an asset was removed.
 */
export function deleteAssetById(id: string, ownerId?: string): { ok: boolean; reason?: string } {
  const idx = db.state.assets.findIndex((a) => a.id === id);
  if (idx < 0) return { ok: false, reason: 'not found' };
  const asset = db.state.assets[idx];
  if (ownerId && asset.ownerId !== ownerId) return { ok: false, reason: 'forbidden' };

  // Only delete the media file if no OTHER asset still references it.
  const others = db.state.assets.filter((_, i) => i !== idx);
  const stillUsed = (file: string | null) => !!file && others.some((a) =>
    mediaFilename(a.url) === file || mediaFilename(a.manifestUrl || '') === file);

  for (const u of [asset.url, asset.manifestUrl]) {
    const f = mediaFilename(u || '');
    if (f && !stillUsed(f)) {
      const p = resolve(config.mediaDir, f);
      if (existsSync(p)) { try { rmSync(p); } catch { /* locked */ } }
    }
  }

  db.state.assets.splice(idx, 1);
  db.flushNow();
  return { ok: true };
}

export interface CleanupReport {
  before: number;
  kept: number;
  removedAssets: number;
  deletedFiles: number;
}

/**
 * Purge non-meaningful assets from the DB and delete their orphaned media +
 * manifest files. Returns a report. Safe to run repeatedly (idempotent).
 */
export function purgeNonsenseAssets(): CleanupReport {
  const before = db.state.assets.length;
  const keep: Asset[] = [];
  const drop: Asset[] = [];
  for (const a of db.state.assets) (isMeaningfulAsset(a) ? keep : drop).push(a);

  // Collect filenames still referenced by kept assets so we never delete them.
  const referenced = new Set<string>();
  for (const a of keep) {
    const f = mediaFilename(a.url);
    if (f) referenced.add(f);
  }

  let deletedFiles = 0;
  const tryDelete = (file: string | null) => {
    if (!file || referenced.has(file)) return;
    const p = resolve(config.mediaDir, file);
    if (existsSync(p)) { try { rmSync(p); deletedFiles++; } catch { /* locked */ } }
  };

  for (const a of drop) {
    tryDelete(mediaFilename(a.url));                    // the media file
    const mf = mediaFilename(a.manifestUrl || '');
    if (mf) tryDelete(mf);                              // its manifest sidecar
  }

  db.state.assets = keep;
  db.flushNow();

  return { before, kept: keep.length, removedAssets: drop.length, deletedFiles };
}

/**
 * Delete media/manifest files on disk that no asset references at all
 * (left behind by failed runs or earlier purges). Conservative: only removes
 * files clearly tied to generations (gw_*, fail_*, manifests, stray svgs).
 */
export function pruneOrphanFiles(): number {
  const referenced = new Set<string>();
  for (const a of db.state.assets) {
    for (const u of [a.url, a.manifestUrl]) {
      const f = u && mediaFilename(u);
      if (f) referenced.add(f);
    }
  }
  let removed = 0;
  let files: string[] = [];
  try { files = readdirSync(config.mediaDir); } catch { return 0; }
  for (const f of files) {
    if (referenced.has(f)) continue;
    // Only prune generation artefacts, never unknown user files.
    if (/^(as_|fail_).*\.json$/.test(f) || /\.svg$/i.test(f)) {
      try { rmSync(resolve(config.mediaDir, f)); removed++; } catch { /* locked */ }
    }
  }
  return removed;
}
