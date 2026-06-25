import { describe, expect, it } from 'vitest';
import { mediaType, isVideoUrl, isAudioUrl } from '@/lib/media';

describe('mediaType', () => {
  it('detects video by extension', () => {
    expect(mediaType('/media/x.mp4')).toBe('video');
    expect(mediaType('/media/x.webm')).toBe('video');
    expect(mediaType('/media/x.mov')).toBe('video');
  });

  it('treats .gif as image so it animates in <img> (AnimateDiff output)', () => {
    // A <video> tag cannot decode a GIF — it must render in <img>.
    expect(mediaType('/media/clip.gif')).toBe('image');
  });

  it('detects audio by extension', () => {
    expect(mediaType('/media/x.wav')).toBe('audio');
    expect(mediaType('/media/x.mp3')).toBe('audio');
    expect(mediaType('/media/x.ogg')).toBe('audio');
    expect(mediaType('/media/x.m4a')).toBe('audio');
    expect(mediaType('/media/x.flac')).toBe('audio');
  });

  it('detects 3D model files by extension', () => {
    expect(mediaType('/media/mesh.glb')).toBe('model');
    expect(mediaType('/media/mesh.gltf')).toBe('model');
  });

  it('treats images and SVG placeholders as image', () => {
    expect(mediaType('/media/x.png')).toBe('image');
    expect(mediaType('/media/x.jpg')).toBe('image');
    expect(mediaType('/media/x.svg')).toBe('image');
  });

  it('is case-insensitive', () => {
    expect(mediaType('/media/X.MP4')).toBe('video');
    expect(mediaType('/media/X.WAV')).toBe('audio');
    expect(mediaType('/media/X.GLB')).toBe('model');
  });

  it('defaults unknown extensions to image (safe fallback)', () => {
    expect(mediaType('/media/x.bin')).toBe('image');
    expect(mediaType('/media/noext')).toBe('image');
  });

  it('helpers agree with mediaType', () => {
    expect(isVideoUrl('/media/x.mp4')).toBe(true);
    expect(isVideoUrl('/media/x.wav')).toBe(false);
    expect(isAudioUrl('/media/x.wav')).toBe(true);
    expect(isAudioUrl('/media/x.png')).toBe(false);
  });
});
