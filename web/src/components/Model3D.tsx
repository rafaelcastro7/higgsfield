import { createElement } from 'react';

// Wrapper around Google's <model-viewer> web component (loaded in index.html).
// Used to display TripoSR-generated .glb meshes. Rendered as createElement to
// avoid declaring a custom JSX intrinsic element.
export function Model3D({ src, autoRotate = true, className }: { src: string; autoRotate?: boolean; className?: string }) {
  return createElement('model-viewer', {
    src,
    'camera-controls': true,
    'auto-rotate': autoRotate ? '' : undefined,
    'touch-action': 'pan-y',
    'shadow-intensity': '1',
    'environment-image': 'neutral',
    exposure: '1',
    loading: 'eager',
    reveal: 'auto',
    className,
    style: { width: '100%', height: '100%', backgroundColor: '#0b0f1a' },
  });
}
