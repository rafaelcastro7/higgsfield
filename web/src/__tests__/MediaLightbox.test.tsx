import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MediaLightbox } from '@/components/MediaLightbox';
import type { Asset } from '@/lib/api';

function makeAsset(overrides: Partial<Asset>): Asset {
  return {
    id: 'as_1',
    ownerId: 'u1',
    ownerName: 'Tester',
    kind: 'image',
    prompt: 'a test prompt',
    model: 'RealVisXL',
    url: '/media/x.png',
    width: 512,
    height: 512,
    likes: 0,
    createdAt: 0,
    ...overrides,
  };
}

describe('MediaLightbox', () => {
  it('renders image assets with save and workflow actions', () => {
    render(
      <MediaLightbox
        asset={makeAsset({ manifestUrl: '/media/as_1.json' })}
        onClose={vi.fn()}
      />
    );
    expect(screen.getByRole('img', { name: 'a test prompt' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Workflow/i })).toHaveAttribute('href', '/media/as_1.json');
    expect(screen.getByRole('link', { name: /Save/i })).toHaveAttribute('href', '/media/x.png');
  });

  it('renders video assets with controls', () => {
    render(
      <MediaLightbox asset={makeAsset({ kind: 'video', url: '/media/x.mp4' })} onClose={vi.fn()} />
    );
    const video = document.body.querySelector('video');
    expect(video).toBeInTheDocument();
    expect(video).toHaveAttribute('controls');
  });

  it('renders audio assets with an audio player', () => {
    render(
      <MediaLightbox asset={makeAsset({ kind: 'music', url: '/media/x.wav' })} onClose={vi.fn()} />
    );
    expect(document.body.querySelector('audio')).toHaveAttribute('src', '/media/x.wav');
  });

  it('renders model assets through Model3D', () => {
    render(
      <MediaLightbox asset={makeAsset({ kind: 'threed', url: '/media/mesh.glb' })} onClose={vi.fn()} />
    );
    expect(document.body.querySelector('model-viewer')).toHaveAttribute('src', '/media/mesh.glb');
  });
});
