import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { placeholderSvg, placeholderWaveform, placeholder3D, placeholderVision, saveManifest, saveMedia, saveText } from '../media.js';

// All placeholder functions must return valid SVG strings

describe('placeholderSvg', () => {
  it('returns a valid SVG string', () => {
    const svg = placeholderSvg('fashion editorial portrait', 768, 960, 'FLUX.1 dev');
    expect(svg).toContain('<svg');
    expect(svg).toContain('</svg>');
    expect(svg).toContain('viewBox');
  });

  it('is deterministic (same seed → same output)', () => {
    const a = placeholderSvg('test-seed', 768, 768, 'Model A');
    const b = placeholderSvg('test-seed', 768, 768, 'Model A');
    expect(a).toBe(b);
  });

  it('differs for different seeds', () => {
    const a = placeholderSvg('seed-alpha', 768, 768, 'Model');
    const b = placeholderSvg('seed-beta', 768, 768, 'Model');
    expect(a).not.toBe(b);
  });

  it('includes the label text (escaped)', () => {
    const svg = placeholderSvg('prompt', 768, 768, 'FLUX.1 dev');
    expect(svg).toContain('FLUX.1 dev');
  });

  it('uses the given dimensions in the viewBox', () => {
    const svg = placeholderSvg('p', 400, 600, 'M');
    expect(svg).toContain('400');
    expect(svg).toContain('600');
  });
});

describe('placeholderWaveform', () => {
  it('returns a valid SVG string', () => {
    const svg = placeholderWaveform('jazz trio upbeat 95 BPM', 768, 960, 'MusicGen Large');
    expect(svg).toContain('<svg');
    expect(svg).toContain('</svg>');
  });

  it('is deterministic', () => {
    const a = placeholderWaveform('same-music', 768, 960, 'Model');
    const b = placeholderWaveform('same-music', 768, 960, 'Model');
    expect(a).toBe(b);
  });
});

describe('placeholder3D', () => {
  it('returns a valid SVG string', () => {
    const svg = placeholder3D('futuristic helmet', 768, 768, 'TripoSG');
    expect(svg).toContain('<svg');
    expect(svg).toContain('</svg>');
  });

  it('is deterministic', () => {
    const a = placeholder3D('same-3d', 768, 768, 'Model');
    const b = placeholder3D('same-3d', 768, 768, 'Model');
    expect(a).toBe(b);
  });
});

describe('placeholderVision', () => {
  it('returns a valid SVG string', () => {
    const svg = placeholderVision('what style is this?', 768, 768);
    expect(svg).toContain('<svg');
    expect(svg).toContain('</svg>');
  });

  it('is deterministic', () => {
    const a = placeholderVision('same-vision', 768, 768);
    const b = placeholderVision('same-vision', 768, 768);
    expect(a).toBe(b);
  });
});

describe('media persistence helpers', () => {
  it('maps generated model and audio MIME types to stable extensions', () => {
    const model = saveMedia(Buffer.from('glb').toString('base64'), 'model/gltf-binary');
    const audio = saveMedia(Buffer.from('mp3').toString('base64'), 'audio/mpeg');
    expect(model.url).toMatch(/\.glb$/);
    expect(audio.url).toMatch(/\.mp3$/);
    expect(existsSync(model.file)).toBe(true);
    expect(existsSync(audio.file)).toBe(true);
  });

  it('writes SVG text and workflow manifests as readable files', () => {
    const text = saveText('<svg></svg>', 'image/svg+xml');
    expect(text.url).toMatch(/\.svg$/);
    expect(readFileSync(text.file, 'utf8')).toBe('<svg></svg>');

    const manifest = saveManifest('as_unit_manifest', { version: 1, ok: true });
    expect(manifest.url).toBe('/media/as_unit_manifest.json');
    expect(JSON.parse(readFileSync(manifest.file, 'utf8'))).toEqual({ version: 1, ok: true });
  });
});
