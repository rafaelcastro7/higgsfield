import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Camera,
  Layers,
  Mic,
  Sparkles,
  Wand2,
} from 'lucide-react';
import {
  IMAGE_MODELS,
  VIDEO_MODELS,
  VIRAL_PRESETS,
  type ModelDef,
  type Preset,
} from '@/data/catalog';
import { api, type Asset } from '@/lib/api';
import { seedRand } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Badge, Skeleton } from '@/components/ui/primitives';
import { MediaTile, MasonryGrid } from '@/components/MediaTile';

/** Deterministic two-stop gradient for decorative placeholder tiles. */
function gradientFor(seed: string): string {
  const r = seedRand(seed);
  const h1 = Math.round(r() * 360);
  const h2 = (h1 + 40 + Math.round(r() * 120)) % 360;
  return `linear-gradient(135deg, hsl(${h1} 60% 35%), hsl(${h2} 55% 22%))`;
}

const STATS = [
  '100+ camera motions',
  '50+ Soul presets',
  '12 generation models',
  'Local-first',
];

export default function Home() {
  return (
    <div className="overflow-hidden">
      <Hero />
      <SupercomputerStrip />
      <ShowcaseStrip />
      <ModelRail
        title="Image models"
        subtitle="Hyper-real photography and stylized art."
        models={IMAGE_MODELS}
        tab="image"
      />
      <ModelRail
        title="Video models"
        subtitle="Cinematic motion, in seconds."
        models={VIDEO_MODELS}
        tab="video"
      />
      <ViralPresets />
      <FeatureBlocks />
      <CommunityPreview />
      <FinalCTA />
    </div>
  );
}

/* ------------------------------ HERO ------------------------------ */
function Hero() {
  return (
    <section className="relative">
      {/* animated grid + radial glow background */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(to right, white 1px, transparent 1px), linear-gradient(to bottom, white 1px, transparent 1px)',
            backgroundSize: '56px 56px',
            maskImage: 'radial-gradient(70% 60% at 50% 35%, black, transparent 80%)',
          }}
        />
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1.2 }}
          className="absolute inset-x-0 top-0 h-[600px]"
          style={{
            background:
              'radial-gradient(50% 45% at 50% 20%, rgba(110,86,207,0.28), transparent 70%)',
          }}
        />
      </div>

      <div className="container-hf relative z-10 flex flex-col items-center py-24 text-center sm:py-32">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <Badge tone="new" className="mb-6">
            <Sparkles className="mr-1 h-3 w-3" /> Local-first AI studio
          </Badge>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.05 }}
          className="max-w-4xl text-4xl font-semibold leading-[1.05] tracking-tight text-white sm:text-6xl"
        >
          Turn ideas, images, and prompts into{' '}
          <span className="bg-gradient-to-r from-brand-glow to-white bg-clip-text text-transparent">
            cinematic AI videos
          </span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.12 }}
          className="mt-5 max-w-2xl text-base text-zinc-400 sm:text-lg"
        >
          More control over every frame. No limits on what you create. Soul images, cinematic
          motion, and talking avatars — all from a single studio.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.18 }}
          className="mt-8 flex flex-col gap-3 sm:flex-row"
        >
          <Link to="/create">
            <Button size="lg" variant="primary">
              Start creating <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
          <Link to="/explore">
            <Button size="lg" variant="outline">
              Explore community
            </Button>
          </Link>
        </motion.div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.28 }}
          className="mt-10 flex flex-wrap items-center justify-center gap-2"
        >
          {STATS.map((s) => (
            <span
              key={s}
              className="rounded-full bg-ink-900 hairline px-3 py-1.5 text-xs text-zinc-300"
            >
              {s}
            </span>
          ))}
        </motion.div>
      </div>
    </section>
  );
}

/* ----------------------- SUPERCOMPUTER STRIP ---------------------- */
function SupercomputerStrip() {
  return (
    <div className="border-y border-white/[0.06] bg-gradient-to-r from-brand/10 via-brand/5 to-transparent">
      <div className="container-hf flex items-center justify-center gap-3 py-3 text-center">
        <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brand-glow">
          Supercomputer
        </span>
        <span className="hidden h-3 w-px bg-white/15 sm:block" />
        <span className="text-xs text-zinc-400 sm:text-sm">
          Production-grade generation, running on your own GPU — no cloud quotas, no waiting room.
        </span>
      </div>
    </div>
  );
}

/* ------------------------- SHOWCASE STRIP ------------------------- */
const SHOWCASE_FILTERS = [
  { id: 'all',      label: 'All'      },
  { id: 'image',    label: 'Images'   },
  { id: 'video',    label: 'Videos'   },
  { id: 'music',    label: 'Music'    },
  { id: 'threed',   label: '3D'       },
  { id: 'faceswap', label: 'FaceSwap' },
  { id: 'enhance',  label: 'Enhance'  },
];

function ShowcaseStrip() {
  const [items, setItems] = useState<Asset[]>([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    (async () => {
      try {
        const res = await api.community(0);
        if (alive.current) setItems(res.items.slice(0, 20));
      } catch { /* degrade silently */ }
      finally { if (alive.current) setLoading(false); }
    })();
    return () => { alive.current = false; };
  }, []);

  const visible = items.filter((a) => {
    if (filter === 'all') return true;
    if (filter === 'image') return a.kind === 'image' || a.kind === 'edit';
    if (filter === 'video') return a.kind === 'video' || a.kind === 'speak';
    if (filter === 'music') return a.kind === 'music';
    if (filter === 'threed') return a.kind === 'threed';
    if (filter === 'faceswap') return a.kind === 'faceswap';
    if (filter === 'enhance') return a.kind === 'enhance';
    return true;
  });

  return (
    <section className="py-10">
      {/* Header row */}
      <div className="container-hf mb-5 flex items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-white">
            Made with Higgsfield
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            Real generations from the community — images, video, music, 3D.
          </p>
        </div>
        <Link to="/explore" className="flex items-center gap-1 text-sm text-zinc-400 transition-colors hover:text-white">
          Explore all <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Filter pills */}
      <div className="container-hf mb-4 flex gap-2 overflow-x-auto pb-1 no-scrollbar">
        {SHOWCASE_FILTERS.map((f) => (
          <button
            key={f.id}
            onClick={() => setFilter(f.id)}
            className={`flex-shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
              filter === f.id
                ? 'border-brand bg-brand/20 text-white'
                : 'border-white/10 text-zinc-400 hover:border-white/20 hover:text-white'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Horizontal scroll of tiles */}
      <div className="no-scrollbar flex gap-3 overflow-x-auto px-4 sm:px-6 lg:px-8 pb-2">
        {loading
          ? Array.from({ length: 8 }, (_, i) => (
              <Skeleton
                key={i}
                className={`flex-shrink-0 rounded-xl ${i % 3 === 0 ? 'w-44 aspect-[3/4]' : i % 3 === 1 ? 'w-44 aspect-square' : 'w-44 aspect-[4/5]'}`}
              />
            ))
          : visible.slice(0, 14).map((a) => (
              <Link
                key={a.id}
                to="/explore"
                className="group relative flex-shrink-0 w-44 overflow-hidden rounded-xl hairline"
                style={{ aspectRatio: a.width && a.height ? `${a.width}/${a.height}` : '3/4' }}
              >
                <img
                  src={a.url}
                  alt={a.prompt}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  loading="lazy"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                <div className="absolute inset-x-0 bottom-0 translate-y-full group-hover:translate-y-0 transition-transform p-2">
                  <p className="text-[10px] text-white/90 line-clamp-2 leading-tight">{a.prompt}</p>
                </div>
              </Link>
            ))}

        {/* CTA tile */}
        {!loading && (
          <Link
            to="/create"
            className="flex-shrink-0 w-44 aspect-[3/4] rounded-xl hairline bg-ink-900 flex flex-col items-center justify-center gap-2 text-center px-3 hover:bg-ink-800 transition-colors"
          >
            <div className="grid h-10 w-10 place-items-center rounded-full bg-brand/20 text-brand-glow">
              <Sparkles className="h-5 w-5" />
            </div>
            <span className="text-xs font-medium text-white">Create yours</span>
            <span className="text-[10px] text-zinc-500">Free · Local GPU</span>
          </Link>
        )}
      </div>
    </section>
  );
}

/* --------------------------- MODEL RAIL --------------------------- */
function ModelRail({
  title,
  subtitle,
  models,
  tab,
}: {
  title: string;
  subtitle: string;
  models: ModelDef[];
  tab: 'image' | 'video';
}) {
  const navigate = useNavigate();
  return (
    <section className="container-hf py-12">
      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-white">{title}</h2>
          <p className="mt-1 text-sm text-zinc-400">{subtitle}</p>
        </div>
        <Link
          to={`/create?tab=${tab}`}
          className="flex items-center gap-1 text-sm text-zinc-400 transition-colors hover:text-white"
        >
          View all <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="no-scrollbar flex gap-4 overflow-x-auto pb-2">
        {models.map((m) => (
          <button
            key={m.id}
            onClick={() => navigate(`/create?tab=${tab}`)}
            className="group w-56 flex-shrink-0 overflow-hidden rounded-2xl bg-ink-850 hairline text-left transition-transform hover:-translate-y-0.5"
          >
            <div
              className="relative aspect-[4/5] w-full"
              style={{ background: gradientFor(m.id) }}
            >
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
              {m.badge && (
                <div className="absolute left-3 top-3">
                  <Badge tone={m.badge.toLowerCase() === 'new' ? 'new' : 'default'}>
                    {m.badge}
                  </Badge>
                </div>
              )}
            </div>
            <div className="p-4">
              <div className="text-sm font-semibold text-white">{m.name}</div>
              <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-zinc-400">{m.blurb}</p>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}

/* -------------------------- VIRAL PRESETS ------------------------- */
function ViralPresets() {
  return (
    <section className="container-hf py-12">
      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-white">Viral presets</h2>
          <p className="mt-1 text-sm text-zinc-400">
            One-click effects engineered to stop the scroll.
          </p>
        </div>
        <Link
          to="/create?tab=video"
          className="flex items-center gap-1 text-sm text-zinc-400 transition-colors hover:text-white"
        >
          View all <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        {VIRAL_PRESETS.map((p: Preset) => (
          <Link
            key={p.id}
            to="/create?tab=video"
            className="group relative aspect-[3/4] overflow-hidden rounded-xl hairline"
            style={{ background: gradientFor(p.id) }}
          >
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-3">
              <div className="text-sm font-semibold text-white">{p.name}</div>
            </div>
            <div className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-black/40 opacity-0 backdrop-blur transition-opacity group-hover:opacity-100">
              <Wand2 className="h-3.5 w-3.5 text-white" />
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

/* -------------------------- FEATURE BLOCKS ------------------------ */
interface Feature {
  id: string;
  eyebrow: string;
  title: string;
  body: string;
  icon: React.ReactNode;
}

const FEATURES: Feature[] = [
  {
    id: 'soul-feature',
    eyebrow: 'Soul',
    title: 'Hyper-real photos with built-in taste',
    body: 'Generate fashion-grade portraits and product shots that look shot on real glass — natural skin, accurate fabric, editorial lighting.',
    icon: <Sparkles className="h-5 w-5" />,
  },
  {
    id: 'cinematic-feature',
    eyebrow: 'Cinematic Video',
    title: '100+ camera motions, director-grade',
    body: 'Dolly, orbit, crane, crash-zoom, FPV drone, dolly-zoom vertigo — apply real cinematography to any still or prompt.',
    icon: <Camera className="h-5 w-5" />,
  },
  {
    id: 'speak-feature',
    eyebrow: 'Speak',
    title: 'Talking avatars that feel alive',
    body: 'Turn a single photo into a lip-synced, expressive talking head. Perfect for shorts, explainers, and avatars.',
    icon: <Mic className="h-5 w-5" />,
  },
  {
    id: 'canvas-feature',
    eyebrow: 'Canvas',
    title: 'Chain everything into a workflow',
    body: 'Compose image, motion, and speak steps on one canvas. Reuse outputs as inputs and iterate without leaving the studio.',
    icon: <Layers className="h-5 w-5" />,
  },
];

function FeatureBlocks() {
  return (
    <section className="container-hf space-y-6 py-12">
      {FEATURES.map((f, i) => {
        const reverse = i % 2 === 1;
        return (
          <motion.div
            key={f.id}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-80px' }}
            transition={{ duration: 0.5 }}
            className={`grid items-center gap-6 rounded-2xl bg-ink-900 hairline p-6 sm:p-8 lg:grid-cols-2 ${
              reverse ? 'lg:[direction:rtl]' : ''
            }`}
          >
            <div className={reverse ? 'lg:[direction:ltr]' : ''}>
              <div className="inline-flex items-center gap-2 rounded-full bg-ink-800 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-brand-glow">
                {f.icon}
                {f.eyebrow}
              </div>
              <h3 className="mt-4 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                {f.title}
              </h3>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-zinc-400">{f.body}</p>
              <Link to="/create" className="mt-5 inline-block">
                <Button variant="outline" size="sm">
                  Try {f.eyebrow} <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>
            <div
              className="aspect-video w-full overflow-hidden rounded-xl"
              style={{ background: gradientFor(f.id) }}
            />
          </motion.div>
        );
      })}
    </section>
  );
}

/* ------------------------ COMMUNITY PREVIEW ----------------------- */
function CommunityPreview() {
  const [items, setItems] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    (async () => {
      try {
        const res = await api.community(0);
        if (alive.current) setItems(res.items.slice(0, 12));
      } catch {
        if (alive.current) setFailed(true);
      } finally {
        if (alive.current) setLoading(false);
      }
    })();
    return () => {
      alive.current = false;
    };
  }, []);

  // if the feed errored, render nothing for this section
  if (failed) return null;

  return (
    <section className="container-hf py-12">
      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-white">From the community</h2>
          <p className="mt-1 text-sm text-zinc-400">A glimpse of what's being made right now.</p>
        </div>
        <Link
          to="/explore"
          className="flex items-center gap-1 text-sm text-zinc-400 transition-colors hover:text-white"
        >
          See more <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {loading ? (
        <div className="columns-2 gap-3 sm:columns-3 lg:columns-4 xl:columns-5">
          {['aspect-[3/4]', 'aspect-square', 'aspect-[4/5]', 'aspect-[9/16]', 'aspect-[3/4]', 'aspect-square', 'aspect-[4/5]', 'aspect-[3/4]'].map(
            (a, i) => (
              <Skeleton key={i} className={`mb-3 w-full ${a}`} />
            )
          )}
        </div>
      ) : items.length === 0 ? null : (
        <MasonryGrid>
          {items.map((a) => (
            <MediaTile key={a.id} asset={a} />
          ))}
        </MasonryGrid>
      )}
    </section>
  );
}

/* ----------------------------- FINAL CTA -------------------------- */
function FinalCTA() {
  return (
    <section className="container-hf py-16">
      <div className="relative overflow-hidden rounded-3xl bg-ink-900 hairline px-6 py-16 text-center sm:px-12">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(50% 80% at 50% 0%, rgba(110,86,207,0.25), transparent 70%)',
          }}
        />
        <div className="relative z-10">
          <h2 className="mx-auto max-w-2xl text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Your next cinematic shot is one prompt away
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-zinc-400">
            Start free. No quotas, no waiting room — generate as fast as your GPU allows.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link to="/create">
              <Button size="lg" variant="gradient">
                Start creating <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link to="/pricing">
              <Button size="lg" variant="outline">
                See pricing
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
