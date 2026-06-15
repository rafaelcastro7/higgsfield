import { useRef, useState } from 'react';
import { Heart, Play } from 'lucide-react';
import type { Asset } from '@/lib/api';
import { cn } from '@/lib/utils';

// Detect by file extension so SVG/PNG placeholders (kind may be "video") render as images.
const isVideo = (a: Asset) => /\.(mp4|webm|gif)$/i.test(a.url);

export function MediaTile({
  asset,
  onLike,
  className,
}: {
  asset: Asset;
  onLike?: (a: Asset) => void;
  className?: string;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [hover, setHover] = useState(false);
  const video = isVideo(asset);

  const handleEnter = () => {
    setHover(true);
    if (videoRef.current) void videoRef.current.play().catch(() => {});
  };
  const handleLeave = () => {
    setHover(false);
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
    }
  };

  return (
    <div
      className={cn(
        'group relative mb-3 break-inside-avoid overflow-hidden rounded-xl bg-ink-850 hairline',
        className
      )}
      style={{ aspectRatio: `${asset.width} / ${asset.height}` }}
      onMouseEnter={handleEnter}
      onMouseLeave={handleLeave}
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
      ) : (
        <img
          src={asset.url}
          alt={asset.prompt}
          loading="lazy"
          className="h-full w-full object-cover"
        />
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
    </div>
  );
}

export function MasonryGrid({ children }: { children: React.ReactNode }) {
  return (
    <div className="columns-2 gap-3 sm:columns-3 lg:columns-4 xl:columns-5">{children}</div>
  );
}
