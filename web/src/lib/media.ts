// Single source of truth for deciding how an asset URL should render in the
// gallery. Detection is by file extension because placeholder art (SVG) may
// carry a "video"/"music" kind but still be an image — the URL is authoritative.

export type MediaType = 'video' | 'audio' | 'model' | 'image';

// NOTE: .gif is intentionally NOT a "video". GIFs animate natively in an <img>
// tag and do NOT play inside a <video> element (browsers can't decode them
// there). AnimateDiff output is a .gif, so it must render as an image.
const VIDEO_RE = /\.(mp4|webm|mov)$/i;
const AUDIO_RE = /\.(wav|mp3|ogg|m4a|flac)$/i;
const MODEL_RE = /\.(glb|gltf)$/i; // 3D meshes (TripoSR) → <model-viewer>

export function mediaType(url: string): MediaType {
  if (VIDEO_RE.test(url)) return 'video';
  if (AUDIO_RE.test(url)) return 'audio';
  if (MODEL_RE.test(url)) return 'model';
  return 'image'; // png, jpg, svg, gif (animated) — all render in <img>
}

export const isVideoUrl = (url: string) => mediaType(url) === 'video';
export const isAudioUrl = (url: string) => mediaType(url) === 'audio';
