import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { Model3D } from '@/components/Model3D';

describe('Model3D', () => {
  it('renders a model-viewer custom element with controls and source', () => {
    const { container } = render(<Model3D src="/media/mesh.glb" />);
    const viewer = container.querySelector('model-viewer');
    expect(viewer).toBeInTheDocument();
    expect(viewer).toHaveAttribute('src', '/media/mesh.glb');
    expect(viewer).toHaveAttribute('camera-controls');
    expect(viewer).toHaveAttribute('auto-rotate');
  });

  it('can disable auto rotation', () => {
    const { container } = render(<Model3D src="/media/mesh.glb" autoRotate={false} />);
    expect(container.querySelector('model-viewer')).not.toHaveAttribute('auto-rotate');
  });
});
