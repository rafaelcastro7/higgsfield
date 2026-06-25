import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ImagePlus, Lock } from 'lucide-react';
import { api, type Asset } from '@/lib/api';
import { useAuth } from '@/store/auth';
import { MediaTile, MasonryGrid } from '@/components/MediaTile';
import { MediaLightbox } from '@/components/MediaLightbox';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/primitives';

export default function Library() {
  const user = useAuth((s) => s.user);
  const ready = useAuth((s) => s.ready);

  const [items, setItems] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [lightbox, setLightbox] = useState<Asset | null>(null);

  useEffect(() => {
    if (!user) {
      setItems([]);
      setLoading(false);
      return;
    }
    let alive = true;
    setLoading(true);
    (async () => {
      try {
        const res = await api.library();
        if (alive) setItems(res.items);
      } catch {
        if (alive) setItems([]);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [user]);

  const handleDelete = useCallback(async (asset: Asset) => {
    if (!window.confirm('Delete this generation permanently? This cannot be undone.')) return;
    let originalIndex = -1;
    setItems((items) => {
      originalIndex = items.findIndex((it) => it.id === asset.id);
      return items.filter((it) => it.id !== asset.id); // optimistic
    });
    try {
      await api.deleteAsset(asset.id);
    } catch {
      // restore at the original position, not the front
      setItems((items) => {
        const copy = items.slice();
        copy.splice(originalIndex < 0 ? copy.length : Math.min(originalIndex, copy.length), 0, asset);
        return copy;
      });
    }
  }, []);

  const handleLike = useCallback(async (asset: Asset) => {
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
      setItems((prev) =>
        prev.map((it) =>
          it.id === asset.id ? { ...it, liked: asset.liked, likes: asset.likes } : it
        )
      );
    }
  }, []);

  return (
    <div className="container-hf py-8 sm:py-12">
      <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
        Your Library
      </h1>
      <p className="mt-1 text-sm text-zinc-400">Everything you've generated, in one place.</p>

      <div className="mt-8">
        {!ready ? (
          <LoadingSkeleton />
        ) : !user ? (
          <EmptyState
            icon={<Lock className="h-6 w-6 text-zinc-400" />}
            title="Log in to see your library"
            body="Your creations are tied to your account. Use Log in at the top right to access them."
          />
        ) : loading ? (
          <LoadingSkeleton />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<ImagePlus className="h-6 w-6 text-zinc-400" />}
            title="Nothing here yet"
            body="Generate your first image or video and it will show up here."
            action={
              <Link to="/create">
                <Button variant="primary">Create your first</Button>
              </Link>
            }
          />
        ) : (
          <MasonryGrid>
            {items.map((a) => (
              <MediaTile key={a.id} asset={a} onLike={handleLike} onOpen={setLightbox} onDelete={handleDelete} />
            ))}
          </MasonryGrid>
        )}
      </div>

      <MediaLightbox asset={lightbox} onClose={() => setLightbox(null)} />
    </div>
  );
}

function LoadingSkeleton() {
  const aspects = [
    'aspect-[3/4]', 'aspect-square', 'aspect-[4/5]', 'aspect-[9/16]',
    'aspect-[3/4]', 'aspect-square', 'aspect-[4/5]', 'aspect-[3/4]',
  ];
  return (
    <div className="columns-2 gap-3 sm:columns-3 lg:columns-4 xl:columns-5">
      {aspects.map((a, i) => (
        <Skeleton key={i} className={`mb-3 w-full ${a}`} />
      ))}
    </div>
  );
}

function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="grid place-items-center rounded-2xl px-6 py-32 text-center"
      style={{ background: 'radial-gradient(ellipse at center, rgba(255,255,255,0.03) 0%, transparent 70%)' }}
    >
      <div className="grid h-20 w-20 place-items-center rounded-2xl bg-gradient-to-br from-ink-800 to-ink-850 shadow-lg hairline">
        <div className="scale-150">{icon}</div>
      </div>
      <h2 className="mt-6 text-xl font-semibold text-white">{title}</h2>
      <p className="mt-2 max-w-sm text-sm text-zinc-400">{body}</p>
      {action && <div className="mt-8">{action}</div>}
    </div>
  );
}
