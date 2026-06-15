import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Coins, Download, ImagePlus, Sparkles, Wand2, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge, Pill, Spinner } from '@/components/ui/primitives';
import { Modal } from '@/components/ui/Modal';
import { AuthModal } from '@/components/layout/AuthModal';
import {
  ASPECT_RATIOS,
  COSTS,
  IMAGE_MODELS,
  MOTION_PRESETS,
  SOUL_PRESETS,
  VIDEO_MODELS,
  VIRAL_PRESETS,
  type GenKind,
  type ModelDef,
  type Preset,
} from '@/data/catalog';
import { api, pollJob, type Asset, type JobResult } from '@/lib/api';
import { useAuth } from '@/store/auth';
import { cn, seedRand } from '@/lib/utils';

type Tab = GenKind;
const TABS: { id: Tab; label: string }[] = [
  { id: 'image', label: 'Soul · Image' },
  { id: 'video', label: 'Video · Motion' },
  { id: 'speak', label: 'Speak · Avatar' },
];

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function Create() {
  const [params, setParams] = useSearchParams();
  const user = useAuth((s) => s.user);
  const refresh = useAuth((s) => s.refresh);
  const ready = useAuth((s) => s.ready);

  const tab = (params.get('tab') as Tab) || 'image';
  const setTab = (t: Tab) => setParams((p) => { p.set('tab', t); return p; }, { replace: true });

  const models = tab === 'video' ? VIDEO_MODELS : IMAGE_MODELS;
  const [modelId, setModelId] = useState(models[0].id);
  useEffect(() => { setModelId((tab === 'video' ? VIDEO_MODELS : IMAGE_MODELS)[0].id); }, [tab]);
  const model = models.find((m) => m.id === modelId) || models[0];

  const [prompt, setPrompt] = useState('');
  const [presetId, setPresetId] = useState<string | null>(null);
  const [negative, setNegative] = useState('');
  const [enhance, setEnhance] = useState(true);
  const [aspect, setAspect] = useState(tab === 'video' ? '9:16' : '4:5');
  useEffect(() => { setAspect(tab === 'video' || tab === 'speak' ? '9:16' : '4:5'); }, [tab]);
  const [initImage, setInitImage] = useState<{ b64: string; preview: string } | null>(null);

  const [authOpen, setAuthOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [job, setJob] = useState<JobResult | null>(null);
  const [result, setResult] = useState<Asset | null>(null);
  const [recent, setRecent] = useState<Asset[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<Asset | null>(null);

  const presets: Preset[] =
    tab === 'image' ? SOUL_PRESETS : tab === 'video' ? [...MOTION_PRESETS, ...VIRAL_PRESETS] : [];
  const preset = presets.find((p) => p.id === presetId) || null;
  const cost = COSTS[tab];

  const ar = ASPECT_RATIOS.find((a) => a.id === aspect) || ASPECT_RATIOS[0];

  const onUpload = async (file?: File) => {
    if (!file) return;
    const b64 = await fileToBase64(file);
    setInitImage({ b64, preview: URL.createObjectURL(file) });
  };

  const canGenerate = useMemo(() => {
    if (busy) return false;
    if (tab === 'speak') return !!prompt.trim() && !!initImage;
    return !!prompt.trim() || !!preset;
  }, [busy, tab, prompt, preset, initImage]);

  const generate = async () => {
    if (!user) { setAuthOpen(true); return; }
    if (user.credits < cost) { setError(`Not enough credits (need ${cost}). Upgrade your plan.`); return; }
    setError(null); setBusy(true); setResult(null); setJob({ id: '', status: 'queued' });
    try {
      const { jobId } = await api.generate({
        kind: tab,
        prompt: prompt.trim(),
        model: model.name,
        presetId: preset?.id,
        presetPrompt: preset?.prompt,
        negative: [preset?.negative, negative].filter(Boolean).join(', '),
        width: ar.w,
        height: ar.h,
        initImage: initImage?.b64,
        enhance,
      });
      const final = await pollJob(jobId, (j) => setJob(j));
      if (final.status === 'done' && final.asset) {
        setResult(final.asset);
        setRecent((r) => [final.asset!, ...r].slice(0, 12));
        void refresh();
      } else {
        setError(final.error || 'Generation failed');
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container-hf py-6">
      {/* Tabs */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-2xl bg-ink-850 p-1 hairline">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                'rounded-xl px-4 py-2 text-sm font-medium transition-colors',
                tab === t.id ? 'bg-white text-black' : 'text-zinc-400 hover:text-white'
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        {user && (
          <div className="flex items-center gap-1.5 rounded-full bg-ink-800 px-3 py-1.5 text-sm">
            <Coins className="h-4 w-4 text-amber-300" /> {user.credits} credits
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
        {/* ---- Control panel ---- */}
        <div className="space-y-4">
          <ModelSelect models={models} value={modelId} onChange={setModelId} />

          {/* init image for video / speak */}
          {(tab === 'video' || tab === 'speak') && (
            <UploadField
              initImage={initImage}
              onUpload={onUpload}
              onClear={() => setInitImage(null)}
              label={tab === 'speak' ? 'Avatar photo (required)' : 'Start frame (optional — image to video)'}
            />
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-zinc-400">
              {tab === 'speak' ? 'Script (what the avatar says)' : 'Prompt'}
            </label>
            <textarea
              className="textarea h-28"
              placeholder={
                tab === 'speak'
                  ? 'Hello! Welcome to my channel...'
                  : tab === 'video'
                  ? 'A lone astronaut walking across a neon desert at dusk...'
                  : 'A fashion editorial portrait, soft window light...'
              }
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
            />
            {tab !== 'speak' && (
              <label className="mt-2 flex items-center gap-2 text-xs text-zinc-400">
                <input type="checkbox" checked={enhance} onChange={(e) => setEnhance(e.target.checked)} className="accent-brand" />
                <Wand2 className="h-3.5 w-3.5" /> Enhance prompt with local AI (Ollama)
              </label>
            )}
          </div>

          {presets.length > 0 && (
            <PresetPicker presets={presets} value={presetId} onChange={setPresetId} tab={tab} />
          )}

          {tab !== 'speak' && (
            <div>
              <label className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-zinc-400">
                Aspect ratio
              </label>
              <div className="flex flex-wrap gap-2">
                {ASPECT_RATIOS.map((a) => (
                  <Pill key={a.id} active={aspect === a.id} onClick={() => setAspect(a.id)}>
                    {a.id}
                  </Pill>
                ))}
              </div>
            </div>
          )}

          {tab !== 'speak' && (
            <details className="rounded-xl bg-ink-850 p-3 hairline">
              <summary className="cursor-pointer text-xs font-medium uppercase tracking-wide text-zinc-400">
                Negative prompt
              </summary>
              <input
                className="input mt-2"
                placeholder="things to avoid…"
                value={negative}
                onChange={(e) => setNegative(e.target.value)}
              />
            </details>
          )}

          <Button
            variant="gradient"
            size="lg"
            className="w-full"
            disabled={!canGenerate}
            loading={busy}
            onClick={generate}
          >
            <Sparkles className="h-4 w-4" />
            {busy ? 'Generating…' : `Generate · ${cost} ${cost === 1 ? 'credit' : 'credits'}`}
          </Button>
          {error && <p className="text-sm text-red-400">{error}</p>}
          {ready && !user && (
            <p className="text-center text-xs text-zinc-500">
              <button className="underline" onClick={() => setAuthOpen(true)}>Log in</button> to start generating (50 free credits).
            </p>
          )}
        </div>

        {/* ---- Output canvas ---- */}
        <div className="space-y-4">
          <OutputStage
            tab={tab}
            busy={busy}
            job={job}
            result={result}
            aspect={ar}
            onOpen={setLightbox}
          />

          {recent.length > 0 && (
            <div>
              <h3 className="mb-2 text-sm font-medium text-zinc-400">This session</h3>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {recent.map((a) => (
                  <button
                    key={a.id}
                    onClick={() => setLightbox(a)}
                    className="aspect-square overflow-hidden rounded-lg bg-ink-850 hairline"
                  >
                    <MediaThumb asset={a} />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <Lightbox asset={lightbox} onClose={() => setLightbox(null)} />
      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
    </div>
  );
}

/* ---------------- subcomponents ---------------- */

function ModelSelect({ models, value, onChange }: { models: ModelDef[]; value: string; onChange: (id: string) => void }) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-zinc-400">Model</label>
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {models.map((m) => {
          const r = seedRand(m.id);
          return (
            <button
              key={m.id}
              onClick={() => onChange(m.id)}
              className={cn(
                'group relative w-28 shrink-0 overflow-hidden rounded-xl text-left transition-all',
                value === m.id ? 'ring-2 ring-white' : 'ring-1 ring-white/10 hover:ring-white/25'
              )}
            >
              <div
                className="h-16 w-full"
                style={{ background: `linear-gradient(135deg, hsl(${r() * 360} 60% 38%), hsl(${r() * 360} 55% 22%))` }}
              />
              <div className="bg-ink-850 p-2">
                <div className="flex items-center gap-1">
                  <span className="truncate text-xs font-medium text-white">{m.name}</span>
                </div>
                {m.badge && <Badge tone="new" className="mt-1">{m.badge}</Badge>}
              </div>
            </button>
          );
        })}
      </div>
      <p className="mt-1.5 text-xs text-zinc-500">{models.find((m) => m.id === value)?.blurb}</p>
    </div>
  );
}

function PresetPicker({ presets, value, onChange, tab }: { presets: Preset[]; value: string | null; onChange: (id: string | null) => void; tab: Tab }) {
  const cats = Array.from(new Set(presets.map((p) => p.category)));
  const [cat, setCat] = useState(cats[0]);
  const shown = presets.filter((p) => p.category === cat);
  return (
    <div>
      <label className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-zinc-400">
        {tab === 'image' ? 'Aesthetic preset' : 'Motion / effect preset'}
      </label>
      <div className="no-scrollbar mb-2 flex gap-1.5 overflow-x-auto">
        {cats.map((c) => (
          <Pill key={c} active={cat === c} onClick={() => setCat(c)} className="text-xs">{c}</Pill>
        ))}
      </div>
      <div className="grid max-h-44 grid-cols-2 gap-2 overflow-y-auto pr-1">
        {shown.map((p) => {
          const r = seedRand(p.id);
          const active = value === p.id;
          return (
            <button
              key={p.id}
              onClick={() => onChange(active ? null : p.id)}
              className={cn(
                'relative overflow-hidden rounded-lg p-2 text-left text-xs transition-all',
                active ? 'ring-2 ring-white' : 'ring-1 ring-white/10 hover:ring-white/25'
              )}
              style={{ background: `linear-gradient(135deg, hsl(${r() * 360} 55% 30%), hsl(${r() * 360} 50% 16%))` }}
            >
              <span className="font-medium text-white drop-shadow">{p.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function UploadField({
  initImage, onUpload, onClear, label,
}: { initImage: { preview: string } | null; onUpload: (f?: File) => void; onClear: () => void; label: string }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div>
      <label className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-zinc-400">{label}</label>
      {initImage ? (
        <div className="relative inline-block">
          <img src={initImage.preview} alt="init" className="h-24 w-24 rounded-xl object-cover hairline" />
          <button onClick={onClear} className="absolute -right-2 -top-2 grid h-6 w-6 place-items-center rounded-full bg-ink-700 hairline">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : (
        <button
          onClick={() => ref.current?.click()}
          className="flex h-24 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-white/15 text-sm text-zinc-400 hover:border-white/30 hover:text-white"
        >
          <ImagePlus className="h-5 w-5" /> Upload image
        </button>
      )}
      <input
        ref={ref}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => onUpload(e.target.files?.[0])}
      />
    </div>
  );
}

function OutputStage({
  tab, busy, job, result, aspect, onOpen,
}: {
  tab: Tab; busy: boolean; job: JobResult | null; result: Asset | null;
  aspect: { w: number; h: number }; onOpen: (a: Asset) => void;
}) {
  return (
    <div
      className="relative grid w-full place-items-center overflow-hidden rounded-2xl bg-ink-900 hairline"
      style={{ aspectRatio: `${aspect.w} / ${aspect.h}`, maxHeight: '70vh' }}
    >
      {result ? (
        <button className="h-full w-full" onClick={() => onOpen(result)}>
          <MediaThumb asset={result} />
        </button>
      ) : busy ? (
        <div className="flex flex-col items-center gap-3 text-center">
          <Spinner className="h-7 w-7" />
          <div className="text-sm text-zinc-300">
            {job?.status === 'queued' && 'Queued on local GPU…'}
            {job?.status === 'running' && (tab === 'image' ? 'Painting pixels…' : 'Rendering frames…')}
          </div>
          <div className="text-xs text-zinc-500">{tab === 'image' ? '~10–40s' : 'video can take 1–5 min on this GPU'}</div>
        </div>
      ) : (
        <div className="px-8 text-center text-zinc-600">
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <Sparkles className="mx-auto mb-2 h-8 w-8" />
            Your generation will appear here.
          </motion.div>
        </div>
      )}
    </div>
  );
}

function MediaThumb({ asset }: { asset: Asset }) {
  const isVid = /\.(mp4|webm|gif)$/i.test(asset.url);
  return isVid ? (
    <video src={asset.url} poster={asset.poster} muted loop autoPlay playsInline className="h-full w-full object-cover" />
  ) : (
    <img src={asset.url} alt={asset.prompt} className="h-full w-full object-cover" />
  );
}

function Lightbox({ asset, onClose }: { asset: Asset | null; onClose: () => void }) {
  return (
    <Modal open={!!asset} onClose={onClose} className="max-w-3xl">
      {asset && (
        <div>
          <div className="overflow-hidden rounded-xl bg-black">
            <MediaThumb asset={asset} />
          </div>
          <div className="mt-3 flex items-start justify-between gap-3">
            <p className="text-sm text-zinc-300">{asset.prompt}</p>
            <a href={asset.url} download>
              <Button size="sm" variant="secondary"><Download className="h-4 w-4" /> Save</Button>
            </a>
          </div>
        </div>
      )}
    </Modal>
  );
}
