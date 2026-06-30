import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Share2 } from 'lucide-react';
import { api, type Asset } from '@/lib/api';
import { MediaTile, MasonryGrid } from '@/components/MediaTile';
import { MediaLightbox } from '@/components/MediaLightbox';
import { Button } from '@/components/ui/Button';
import { Pill, Skeleton, Spinner } from '@/components/ui/primitives';
import { useAuth } from '@/store/auth';

/** Stacked thumbnail strip used in the community hero */
const HERO_PLACEHOLDERS = ['#6e56cf', '#3b82f6', '#10b981', '#f59e0b', '#ef4444'];

function CommunityHero({ onShare, totalItems }: { onShare: () => void; totalItems: number }) {
  return (
    <div className="mb-10 flex flex-col items-center gap-5 py-10 text-center">
      {/* stacked preview tiles */}
      <div className="relative flex h-16 w-48 items-center justify-center">
        {HERO_PLACEHOLDERS.map((bg, i) => (
          <div
            key={i}
            className="absolute h-14 w-11 overflow-hidden rounded-lg hairline"
            style={{
              background: bg,
              left: `${i * 20}px`,
              transform: `rotate(${(i - 2) * 4}deg)`,
              zIndex: i,
            }}
          />
        ))}
      </div>

      <div className="space-y-2">
        <h1 className="text-3xl font-extrabold uppercase tracking-tight text-white sm:text-4xl">
          Created by the community
        </h1>
        <p className="text-2xl font-extrabold uppercase tracking-tight text-brand-glow sm:text-3xl">
          Open Source · Multimodal
        </p>
        {totalItems > 0 && (
          <p className="text-sm text-zinc-500">
            <span className="tabular-nums text-zinc-300 font-semibold">{totalItems.toLocaleString()}</span> generations
          </p>
        )}
      </div>

      <Button variant="gradient" onClick={onShare}>
        <Share2 className="h-4 w-4" /> Share your generations
      </Button>
    </div>
  );
}

type Filter = 'all' | 'image' | 'video' | 'audio' | 'threed' | 'vision' | 'faceswap' | 'enhance';

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all',      label: 'All'      },
  { id: 'image',    label: 'Images'   },
  { id: 'video',    label: 'Video'    },
  { id: 'audio',    label: 'Audio'    },
  { id: 'threed',   label: '3D'       },
  { id: 'vision',   label: 'Vision'   },
  { id: 'faceswap', label: 'FaceSwap' },
  { id: 'enhance',  label: 'Enhance'  },
];

function matchesFilter(a: Asset, f: Filter): boolean {
  if (f === 'all')      return true;
  if (f === 'image')    return a.kind === 'image' || a.kind === 'edit';
  if (f === 'video')    return a.kind === 'video' || a.kind === 'speak';
  if (f === 'audio')    return a.kind === 'music';
  if (f === 'threed')   return a.kind === 'threed';
  if (f === 'vision')   return a.kind === 'vision';
  if (f === 'faceswap') return a.kind === 'faceswap';
  return a.kind === 'enhance';
}

export default function Explore() {
  const { user } = useAuth();
  const [items, setItems] = useState<Asset[]>([]);
  const [next, setNext] = useState<number | null>(0);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const [lightbox, setLightbox] = useState<Asset | null>(null);

  const sentinelRef = useRef<HTMLDivElement | null>(null);
  // guard against concurrent loads triggered by the observer
  const loadingRef = useRef(false);
  // guard against setState after unmount. Must reset to true on (re)mount —
  // React StrictMode mounts→unmounts→remounts in dev, and a cleanup-only reset
  // would leave it false on the second mount, blocking all state updates.
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const loadMore = useCallback(async () => {
    if (loadingRef.current) return;
    const cursor = next;
    if (cursor === null) return;
    loadingRef.current = true;
    setLoading(true);
    try {
      const res = await api.community(cursor);
      if (!mountedRef.current) return;
      setItems((prev) => [...prev, ...res.items]);
      setNext(res.next);
    } catch {
      // backend may be down — stop paginating, degrade gracefully
      if (mountedRef.current) setNext(null);
    } finally {
      loadingRef.current = false;
      if (mountedRef.current) setLoading(false);
    }
  }, [next]);

  // first page
  useEffect(() => {
    void loadMore();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // infinite scroll sentinel
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || next === null) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) void loadMore();
      },
      { rootMargin: '600px 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [loadMore, next]);

  const handleDelete = useCallback(async (asset: Asset) => {
    if (!window.confirm('Delete this generation permanently? This cannot be undone.')) return;
    let originalIndex = -1;
    setItems((items) => {
      originalIndex = items.findIndex((it) => it.id === asset.id);
      return items.filter((it) => it.id !== asset.id);
    });
    try {
      await api.deleteAsset(asset.id);
    } catch {
      setItems((items) => {
        const copy = items.slice();
        copy.splice(originalIndex < 0 ? copy.length : Math.min(originalIndex, copy.length), 0, asset);
        return copy;
      });
    }
  }, []);

  const handleLike = useCallback(async (asset: Asset) => {
    // optimistic toggle
    setItems((prev) =>
      prev.map((it) =>
        it.id === asset.id
          ? { ...it, liked: !it.liked, likes: it.likes + (it.liked ? -1 : 1) }
          : it
      )
    );
    try {
      const res = await api.like(asset.id);
      setItems((prev) =>
        prev.map((it) =>
          it.id === asset.id ? { ...it, liked: res.liked, likes: res.likes } : it
        )
      );
    } catch {
      // revert on failure
      setItems((prev) =>
        prev.map((it) =>
          it.id === asset.id
            ? { ...it, liked: asset.liked, likes: asset.likes }
            : it
        )
      );
    }
  }, []);

  const visible = items.filter((a) => matchesFilter(a, filter));
  const firstLoad = loading && items.length === 0;

  return (
    <div className="container-hf py-8 sm:py-12">
      <CommunityHero onShare={() => window.location.assign('/create')} totalItems={items.length} />

      <div className="mb-6 flex items-center justify-between gap-4">
        <div className="flex gap-2">
          {FILTERS.map((f) => (
            <Pill key={f.id} active={filter === f.id} onClick={() => setFilter(f.id)}>
              {f.label}
            </Pill>
          ))}
        </div>
        {user && (
          <Link to="/create" className="text-sm text-zinc-400 hover:text-white transition-colors">
            + New creation
          </Link>
        )}
      </div>

      {firstLoad ? (
        <SkeletonGrid />
      ) : visible.length === 0 ? (
        <div className="grid place-items-center rounded-2xl bg-ink-900 hairline py-24 text-center">
          <p className="text-zinc-400">No creations to show here yet.</p>
        </div>
      ) : (
        <MasonryGrid>
          {visible.map((a) => (
            <MediaTile key={a.id} asset={a} onLike={handleLike} onOpen={setLightbox}
              onDelete={user && a.ownerId === user.id ? handleDelete : undefined} />
          ))}
        </MasonryGrid>
      )}

      {/* sentinel + loading state for subsequent pages */}
      <div ref={sentinelRef} className="h-px w-full" />
      {loading && items.length > 0 && (
        <div className="flex justify-center py-8">
          <Spinner />
        </div>
      )}

      <MediaLightbox asset={lightbox} onClose={() => setLightbox(null)} />
    </div>
  );
}

function SkeletonGrid() {
  // varied heights (via aspect classes) to mimic the masonry rhythm
  const aspects = [
    'aspect-[3/4]', 'aspect-square', 'aspect-[4/5]', 'aspect-[9/16]',
    'aspect-[3/4]', 'aspect-square', 'aspect-[4/5]', 'aspect-[3/4]',
    'aspect-[9/16]', 'aspect-square', 'aspect-[4/5]', 'aspect-[3/4]',
  ];
  return (
    <div className="columns-2 gap-3 sm:columns-3 lg:columns-4 xl:columns-5">
      {aspects.map((a, i) => (
        <Skeleton key={i} className={`mb-3 w-full ${a}`} />
      ))}
    </div>
  );
}
