import { useRef, useState } from 'react';
import { Box, Heart, Music, Play, Trash2 } from 'lucide-react';
import type { Asset } from '@/lib/api';
import type { GenKind } from '@/data/catalog';
import { cn } from '@/lib/utils';
import { mediaType } from '@/lib/media';

const KIND_BADGE: Partial<Record<GenKind, string>> = {
  video:    'VIDEO',
  speak:    'VOICE',
  music:    'AUDIO',
  threed:   '3D',
  vision:   'VISION',
  edit:     'EDIT',
  faceswap: 'SWAP',
  enhance:  'ENHANCE',
};

export function MediaTile({
  asset,
  onLike,
  onOpen,
  onDelete,
  className,
}: {
  asset: Asset;
  onLike?: (a: Asset) => void;
  onOpen?: (a: Asset) => void;
  onDelete?: (a: Asset) => void;
  className?: string;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [hover, setHover] = useState(false);
  const type = mediaType(asset.url);
  const video = type === 'video';
  const audio = type === 'audio';
  const model = type === 'model';

  const hoverRef = useRef(false);
  const handleEnter = () => {
    setHover(true);
    hoverRef.current = true;
    const v = videoRef.current;
    if (v) void v.play().then(() => { if (!hoverRef.current) v.pause(); }).catch(() => {});
  };
  const handleLeave = () => {
    setHover(false);
    hoverRef.current = false;
    const v = videoRef.current;
    if (v) { v.pause(); v.currentTime = 0; }
  };

  return (
    <div
      className={cn(
        'group relative mb-3 break-inside-avoid overflow-hidden rounded-xl bg-ink-850 hairline',
        onOpen && !audio && 'cursor-pointer',
        className
      )}
      style={{ aspectRatio: `${asset.width} / ${asset.height}` }}
      onMouseEnter={handleEnter}
      onMouseLeave={handleLeave}
      onClick={onOpen && !audio ? () => onOpen(asset) : undefined}
    >
      {video ? (
        <>
          <video
            ref={videoRef}
            src={asset.url}
            poster={asset.poster}
            muted
            loop
            playsInline
            preload="none"
            className="h-full w-full object-cover"
          />
          {!hover && (
            <div className="pointer-events-none absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-black/50 backdrop-blur">
              <Play className="h-3.5 w-3.5 fill-white text-white" />
            </div>
          )}
        </>
      ) : audio ? (
        <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-gradient-to-br from-brand/30 to-ink-900 p-4">
          {asset.poster ? (
            <img src={asset.poster} alt={asset.prompt} className="absolute inset-0 h-full w-full object-cover opacity-40" />
          ) : (
            <Music className="h-10 w-10 text-white/70" />
          )}
          <audio
            src={asset.url}
            controls
            preload="none"
            className="relative z-10 w-full max-w-[240px]"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      ) : model ? (
        // Live WebGL viewers are heavy; show a 3D card in the grid and render the
        // real <model-viewer> in the lightbox on click.
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-indigo-500/25 to-ink-900">
          <Box className="h-10 w-10 text-white/70" />
          <span className="text-[11px] uppercase tracking-wide text-white/60">3D model · click to view</span>
        </div>
      ) : (
        <img
          src={asset.url}
          alt={asset.prompt}
          loading="lazy"
          className="h-full w-full object-cover"
        />
      )}

      {/* kind badge — always visible for non-image types */}
      {KIND_BADGE[asset.kind] && (
        <div className="pointer-events-none absolute bottom-2 left-2 rounded-full bg-black/60 px-2 py-0.5 text-[9px] font-bold uppercase tracking-widest text-white/80 backdrop-blur">
          {KIND_BADGE[asset.kind]}
        </div>
      )}

      {/* hover overlay */}
      <div className="pointer-events-none absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/80 via-black/0 to-black/0 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
        <div className="p-3">
          <p className="line-clamp-2 text-xs text-zinc-200">{asset.prompt}</p>
          <div className="mt-1.5 flex items-center justify-between">
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-zinc-300 backdrop-blur">
              {asset.model}
            </span>
          </div>
        </div>
      </div>

      <button
        onClick={(e) => {
          e.stopPropagation();
          onLike?.(asset);
        }}
        className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-black/50 px-2 py-1 text-xs text-white opacity-0 backdrop-blur transition-opacity group-hover:opacity-100"
      >
        <Heart className={cn('h-3.5 w-3.5', asset.liked && 'fill-red-500 text-red-500')} />
        {asset.likes}
      </button>

      {onDelete && (
        <button
          aria-label="Delete"
          title="Delete"
          onClick={(e) => {
            e.stopPropagation();
            onDelete(asset);
          }}
          className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-black/50 text-white opacity-0 backdrop-blur transition-opacity hover:bg-red-600 group-hover:opacity-100"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

export function MasonryGrid({ children }: { children: React.ReactNode }) {
  return (
    <div className="columns-2 gap-3 sm:columns-3 lg:columns-4 xl:columns-5">{children}</div>
  );
}
