import { useCallback, useEffect, useState } from 'react';
import { Coins, Crown, Sparkles, UserRound } from 'lucide-react';
import { api, type Asset } from '@/lib/api';
import { useAuth } from '@/store/auth';
import { formatCredits } from '@/lib/utils';
import { Avatar } from '@/components/layout/Avatar';
import { MediaTile, MasonryGrid } from '@/components/MediaTile';
import { Skeleton } from '@/components/ui/primitives';

const PLAN_LABEL: Record<string, string> = {
  free: 'Free',
  basic: 'Basic',
  pro: 'Pro',
  ultimate: 'Ultimate',
};

export default function Profile() {
  const user = useAuth((s) => s.user);
  const ready = useAuth((s) => s.ready);

  const [items, setItems] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);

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

  if (ready && !user) {
    return (
      <div className="container-hf py-8 sm:py-12">
        <div className="grid place-items-center rounded-2xl bg-ink-900 hairline px-6 py-24 text-center">
          <div className="grid h-12 w-12 place-items-center rounded-full bg-ink-800">
            <UserRound className="h-6 w-6 text-zinc-400" />
          </div>
          <h1 className="mt-4 text-lg font-semibold text-white">Log in to view your profile.</h1>
          <p className="mt-1.5 max-w-sm text-sm text-zinc-400">
            Use Log in at the top right to access your account and creations.
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    // session check still in flight
    return (
      <div className="container-hf py-8 sm:py-12">
        <Skeleton className="h-24 w-full rounded-2xl" />
      </div>
    );
  }

  const memberSince = new Date().getFullYear();

  return (
    <div className="container-hf py-8 sm:py-12">
      {/* header */}
      <div className="flex flex-col items-center gap-5 rounded-2xl bg-ink-900 hairline p-6 sm:flex-row sm:items-center sm:gap-6 sm:p-8">
        <Avatar name={user.name} hue={user.avatarHue} size={72} />
        <div className="text-center sm:text-left">
          <h1 className="text-2xl font-semibold tracking-tight text-white">{user.name}</h1>
          <p className="mt-0.5 text-sm text-zinc-400">{user.email}</p>
        </div>
      </div>

      {/* stat cards */}
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          icon={<Crown className="h-4 w-4 text-amber-300" />}
          label="Plan"
          value={PLAN_LABEL[user.plan] ?? user.plan}
        />
        <StatCard
          icon={<Coins className="h-4 w-4 text-amber-300" />}
          label="Credits"
          value={formatCredits(user.credits)}
        />
        <StatCard
          icon={<Sparkles className="h-4 w-4 text-brand-glow" />}
          label="Member"
          value={`Since ${memberSince}`}
        />
      </div>

      {/* creations */}
      <div className="mt-10">
        <h2 className="text-xl font-semibold tracking-tight text-white">Your creations</h2>
        <div className="mt-5">
          {loading ? (
            <CreationsSkeleton />
          ) : items.length === 0 ? (
            <div className="grid place-items-center rounded-2xl bg-ink-900 hairline py-16 text-center">
              <p className="text-sm text-zinc-400">No creations yet.</p>
            </div>
          ) : (
            <MasonryGrid>
              {items.map((a) => (
                <MediaTile key={a.id} asset={a} onLike={handleLike} />
              ))}
            </MasonryGrid>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-2xl bg-ink-850 hairline p-5">
      <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
        {icon}
        {label}
      </div>
      <div className="mt-2 text-2xl font-semibold text-white">{value}</div>
    </div>
  );
}

function CreationsSkeleton() {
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
