import { describe, expect, it } from 'vitest';
import { canGenerateCreateTab, normalizeCreateTab, requiresUpload, showsUpload } from '@/lib/create';

describe('normalizeCreateTab', () => {
  it('keeps valid tabs intact', () => {
    expect(normalizeCreateTab('vision')).toBe('vision');
    expect(normalizeCreateTab('video')).toBe('video');
    expect(normalizeCreateTab('enhance')).toBe('enhance');
  });

  it('falls back to image for invalid or missing tabs', () => {
    expect(normalizeCreateTab('bogus')).toBe('image');
    expect(normalizeCreateTab(null)).toBe('image');
    expect(normalizeCreateTab(undefined)).toBe('image');
  });
});

describe('canGenerateCreateTab', () => {
  it('requires both an upload and either prompt or preset for vision', () => {
    expect(canGenerateCreateTab({
      tab: 'vision',
      busy: false,
      prompt: '',
      hasPreset: false,
      hasUpload: true,
    })).toBe(false);

    expect(canGenerateCreateTab({
      tab: 'vision',
      busy: false,
      prompt: 'describe this shot',
      hasPreset: false,
      hasUpload: true,
    })).toBe(true);

    expect(canGenerateCreateTab({
      tab: 'vision',
      busy: false,
      prompt: '',
      hasPreset: true,
      hasUpload: true,
    })).toBe(true);
  });

  it('requires an upload for speak and edit', () => {
    expect(canGenerateCreateTab({
      tab: 'speak',
      busy: false,
      prompt: 'hello world',
      hasPreset: false,
      hasUpload: false,
    })).toBe(false);

    expect(canGenerateCreateTab({
      tab: 'edit',
      busy: false,
      prompt: 'make it cinematic',
      hasPreset: false,
      hasUpload: false,
    })).toBe(false);
  });

  it('requires upload but not prompt for enhance', () => {
    expect(canGenerateCreateTab({
      tab: 'enhance',
      busy: false,
      prompt: '',
      hasPreset: false,
      hasUpload: false,
    })).toBe(false);

    expect(canGenerateCreateTab({
      tab: 'enhance',
      busy: false,
      prompt: '',
      hasPreset: false,
      hasUpload: true,
    })).toBe(true);
  });

  it('requires both target and source upload for faceswap', () => {
    expect(canGenerateCreateTab({
      tab: 'faceswap',
      busy: false,
      prompt: '',
      hasPreset: false,
      hasUpload: false,
      hasSourceUpload: false,
    })).toBe(false);

    expect(canGenerateCreateTab({
      tab: 'faceswap',
      busy: false,
      prompt: '',
      hasPreset: false,
      hasUpload: true,
      hasSourceUpload: false,
    })).toBe(false);

    expect(canGenerateCreateTab({
      tab: 'faceswap',
      busy: false,
      prompt: '',
      hasPreset: false,
      hasUpload: true,
      hasSourceUpload: true,
    })).toBe(true);
  });

  it('allows threed from text alone or optional upload', () => {
    expect(canGenerateCreateTab({
      tab: 'threed',
      busy: false,
      prompt: 'futuristic helmet',
      hasPreset: false,
      hasUpload: false,
    })).toBe(true);
  });

  it('respects busy state for every tab', () => {
    expect(canGenerateCreateTab({
      tab: 'image',
      busy: true,
      prompt: 'portrait',
      hasPreset: false,
      hasUpload: false,
    })).toBe(false);
  });
});

describe('upload requirements', () => {
  it('shows upload for every non-image/non-music tab', () => {
    expect(showsUpload('image')).toBe(false);
    expect(showsUpload('music')).toBe(false);
    expect(showsUpload('video')).toBe(true);
    expect(showsUpload('enhance')).toBe(true);
    expect(showsUpload('threed')).toBe(true);
    expect(showsUpload('faceswap')).toBe(true);
  });

  it('requires uploads only for image-dependent flows', () => {
    expect(requiresUpload('speak')).toBe(true);
    expect(requiresUpload('vision')).toBe(true);
    expect(requiresUpload('edit')).toBe(true);
    expect(requiresUpload('enhance')).toBe(true);
    expect(requiresUpload('video')).toBe(false);
    expect(requiresUpload('threed')).toBe(false);
    expect(requiresUpload('faceswap')).toBe(true);
  });
});
