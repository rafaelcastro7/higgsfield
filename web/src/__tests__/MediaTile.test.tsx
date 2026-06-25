import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MediaTile } from '@/components/MediaTile';
import type { Asset } from '@/lib/api';

function makeAsset(overrides: Partial<Asset>): Asset {
  return {
    id: 'as_1',
    ownerId: 'u1',
    ownerName: 'Tester',
    kind: 'image',
    prompt: 'a test prompt',
    model: 'FLUX.1 dev',
    url: '/media/x.png',
    width: 512,
    height: 512,
    likes: 3,
    liked: false,
    createdAt: 0,
    ...overrides,
  };
}

describe('MediaTile media rendering', () => {
  it('renders an <img> for image assets (incl. SVG placeholders)', () => {
    const { container } = render(<MediaTile asset={makeAsset({ url: '/media/x.png' })} />);
    expect(container.querySelector('img')).toBeInTheDocument();
    expect(container.querySelector('video')).not.toBeInTheDocument();
    expect(container.querySelector('audio')).not.toBeInTheDocument();
  });

  it('renders a <video> for video assets', () => {
    const { container } = render(<MediaTile asset={makeAsset({ kind: 'video', url: '/media/x.mp4' })} />);
    expect(container.querySelector('video')).toBeInTheDocument();
  });

  it('renders an <audio> player for real audio assets — gallery consultability', () => {
    const { container } = render(<MediaTile asset={makeAsset({ kind: 'music', url: '/media/song.wav' })} />);
    const el = container.querySelector('audio');
    expect(el).toBeInTheDocument();
    expect(el).toHaveAttribute('src', '/media/song.wav');
    expect(el).toHaveAttribute('controls');
    // must NOT fall back to a broken <img>
    expect(container.querySelector('img')).not.toBeInTheDocument();
  });

  it('renders a lightweight 3D card for model assets', () => {
    render(<MediaTile asset={makeAsset({ kind: 'threed', url: '/media/mesh.glb' })} />);
    expect(screen.getByText(/3D model/i)).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('shows prompt and model in the overlay', () => {
    render(<MediaTile asset={makeAsset({ prompt: 'neon city', model: 'Wan 2.2' })} />);
    expect(screen.getByText('neon city')).toBeInTheDocument();
    expect(screen.getByText('Wan 2.2')).toBeInTheDocument();
  });

  it('fires onLike when the like button is clicked', async () => {
    const onLike = vi.fn();
    render(<MediaTile asset={makeAsset({ likes: 7 })} onLike={onLike} />);
    await userEvent.click(screen.getByRole('button'));
    expect(onLike).toHaveBeenCalledTimes(1);
  });
});
