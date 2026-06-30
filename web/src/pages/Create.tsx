import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Coins, Eye, ImagePlus, Layers, Sparkles, User, Wand2, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge, Pill, Spinner } from '@/components/ui/primitives';
import { AuthModal } from '@/components/layout/AuthModal';
import {
  ASPECT_RATIOS,
  COSTS,
  EDIT_MODELS,
  EDIT_PRESETS,
  ENHANCE_MODELS,
  FACESWAP_MODELS,
  IMAGE_MODELS,
  MOTION_PRESETS,
  MUSIC_MODELS,
  MUSIC_PRESETS,
  SOUL_PRESETS,
  SPEAK_MODELS,
  THREED_MODELS,
  THREED_PRESETS,
  VIDEO_MODELS,
  VIRAL_PRESETS,
  VISION_MODELS,
  VISION_PRESETS,
  type ModelDef,
  type Preset,
} from '@/data/catalog';
import { api, pollJob, type Asset, type JobResult } from '@/lib/api';
import { canGenerateCreateTab, normalizeCreateTab, showsUpload, type CreateTab } from '@/lib/create';
import { mediaType } from '@/lib/media';
import { MediaLightbox } from '@/components/MediaLightbox';
import { Model3D } from '@/components/Model3D';
import { useAuth } from '@/store/auth';
import { cn, seedRand } from '@/lib/utils';

const TABS: { id: CreateTab; label: string }[] = [
  { id: 'image',   label: 'Image'   },
  { id: 'video',   label: 'Video'   },
  { id: 'speak',   label: 'Voice'   },
  { id: 'music',   label: 'Music'   },
  { id: 'faceswap',label: 'FaceSwap'},
  { id: 'edit',    label: 'Edit'    },
  { id: 'enhance', label: 'Enhance' },
  { id: 'threed',  label: '3D'      },
  { id: 'vision',  label: 'Vision'  },
];

function getModels(tab: CreateTab): ModelDef[] {
  switch (tab) {
    case 'image':   return IMAGE_MODELS;
    case 'video':   return VIDEO_MODELS;
    case 'speak':   return SPEAK_MODELS;
    case 'music':   return MUSIC_MODELS;
    case 'faceswap':return FACESWAP_MODELS;
    case 'edit':    return EDIT_MODELS;
    case 'enhance': return ENHANCE_MODELS;
    case 'threed':  return THREED_MODELS;
    case 'vision':  return VISION_MODELS;
    default:        return IMAGE_MODELS;
  }
}

function getPresets(tab: CreateTab): Preset[] {
  switch (tab) {
    case 'image':  return SOUL_PRESETS;
    case 'video':  return [...MOTION_PRESETS, ...VIRAL_PRESETS];
    case 'music':  return MUSIC_PRESETS;
    case 'edit':   return EDIT_PRESETS;
    case 'threed': return THREED_PRESETS;
    case 'vision': return VISION_PRESETS;
    default:       return [];
  }
}

const UPLOAD_LABEL: Partial<Record<CreateTab, string>> = {
  video:   'Start frame (optional — image to video)',
  speak:   'Avatar photo (required)',
  faceswap:'Target image (required — face will replace the face here)',
  edit:    'Image to edit (required)',
  enhance: 'Image to enhance (required)',
  threed:  'Reference image (optional — image to 3D)',
  vision:  'Image to analyze (required)',
};

const PROMPT_LABEL: Partial<Record<CreateTab, string>> = {
  speak:   'Script (what the avatar says)',
  music:   'Describe the music you want',
  faceswap:'Optional prompt (describes the target image)',
  edit:    'What to change (instruction)',
  enhance: 'Optional hint (e.g. "landscape photo, preserve sky")',
  threed:  'Describe the object / style',
  vision:  'Question about this image',
};

const PROMPT_PLACEHOLDER: Partial<Record<CreateTab, string>> = {
  image:  'A fashion editorial portrait, soft window light, tokyo street at night...',
  video:  'A lone astronaut walking across a neon desert at dusk, dolly in...',
  speak:  'Hello! Welcome to my channel...',
  music:  'Upbeat jazz trio, piano, bass and drums, 95 BPM, warm and lively...',
  faceswap:'Upload source face + target image to swap faces',
  edit:   'Remove the background and replace with a neon city night...',
  threed: 'A futuristic space helmet with glowing visor...',
  vision: 'What artistic style is this and how could I recreate it?',
};

const BUSY_MSG: Partial<Record<CreateTab, string>> = {
  image:   'Painting pixels…',
  video:   'Rendering frames…',
  speak:   'Generating voice…',
  music:   'Composing audio…',
  faceswap:'Swapping faces…',
  edit:    'Editing image…',
  enhance: 'Enhancing image…',
  threed:  'Sculpting mesh…',
  vision:  'Analyzing image…',
};

const TIME_HINT: Partial<Record<CreateTab, string>> = {
  image:   '~10–40 s',
  video:   '1–5 min on this GPU',
  speak:   '~5–15 s',
  music:   '~15–30 s',
  faceswap:'~10–30 s',
  edit:    '~10–45 s',
  enhance: '~30–90 s (4x upscale)',
  threed:  '~30–90 s',
  vision:  '~5–15 s',
};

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

  const rawTab = params.get('tab');
  const tab = normalizeCreateTab(rawTab);
  const setTab = (t: CreateTab) => setParams((p) => {
    const next = new URLSearchParams(p);
    next.set('tab', t);
    return next;
  }, { replace: true });

  useEffect(() => {
    if (rawTab === null || rawTab === tab) return;
    setParams((p) => {
      const next = new URLSearchParams(p);
      next.set('tab', tab);
      return next;
    }, { replace: true });
  }, [rawTab, setParams, tab]);

  const models = getModels(tab);
  const [modelId, setModelId] = useState(models[0].id);
  useEffect(() => { setModelId(getModels(tab)[0].id); }, [tab]);
  const model = models.find((m) => m.id === modelId) || models[0];

  // Honest routing: which real local backend the system auto-selects for this kind.
  const [routing, setRouting] = useState<Record<string, { model: string; note: string; real: boolean }>>({});
  useEffect(() => {
    let alive = true;
    api.models().then((r) => { if (alive) setRouting(r.routing); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  const activeBackend = routing[tab];

  const [prompt, setPrompt] = useState('');
  const [presetId, setPresetId] = useState<string | null>(null);
  const [negative, setNegative] = useState('');
  const [seed, setSeed] = useState('');
  const [enhance, setEnhance] = useState(true);
  const [aspect, setAspect] = useState('4:5');
  useEffect(() => {
    setAspect((tab === 'video' || tab === 'speak' || tab === 'music') ? '9:16' : '4:5');
    setPresetId(null);
  }, [tab]);

  const [editMode, setEditMode] = useState<EditMode>('img2img');

  const [initImage, setInitImage] = useState<{ b64: string; preview: string } | null>(null);
  const [sourceImage, setSourceImage] = useState<{ b64: string; preview: string } | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [job, setJob] = useState<JobResult | null>(null);
  const [result, setResult] = useState<Asset | null>(null);
  const [recent, setRecent] = useState<Asset[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<Asset | null>(null);

  const presets = getPresets(tab);
  const preset = presets.find((p) => p.id === presetId) || null;
  const cost = COSTS[tab];
  const ar = ASPECT_RATIOS.find((a) => a.id === aspect) || ASPECT_RATIOS[0];

  const showUpload = showsUpload(tab);

  // Track the live preview URL so we can revoke it OUTSIDE state updaters
  // (revoking inside a setState updater is an impure side-effect that
  // StrictMode would double-invoke).
  const initImageRef = useRef<{ preview: string } | null>(null);
  useEffect(() => { initImageRef.current = initImage; }, [initImage]);
  useEffect(() => () => { if (initImageRef.current) URL.revokeObjectURL(initImageRef.current.preview); }, []);

  const onUpload = async (file?: File) => {
    if (!file) return;
    const b64 = await fileToBase64(file);
    if (initImageRef.current) URL.revokeObjectURL(initImageRef.current.preview);
    setInitImage({ b64, preview: URL.createObjectURL(file) });
  };
  const clearInitImage = () => {
    if (initImageRef.current) URL.revokeObjectURL(initImageRef.current.preview);
    setInitImage(null);
  };

  const sourceImageRef = useRef<{ preview: string } | null>(null);
  const onUploadSource = async (file?: File) => {
    if (!file) return;
    const b64 = await fileToBase64(file);
    if (sourceImageRef.current) URL.revokeObjectURL(sourceImageRef.current.preview);
    const preview = URL.createObjectURL(file);
    setSourceImage({ b64, preview });
    sourceImageRef.current = { preview };
  };
  const clearSourceImage = () => {
    if (sourceImageRef.current) URL.revokeObjectURL(sourceImageRef.current.preview);
    setSourceImage(null);
    sourceImageRef.current = null;
  };

  const canGenerate = useMemo(() => {
    return canGenerateCreateTab({
      tab,
      busy,
      prompt,
      hasPreset: !!preset,
      hasUpload: !!initImage,
      hasSourceUpload: !!sourceImage,
    });
  }, [busy, initImage, sourceImage, preset, prompt, tab]);

  const generate = async () => {
    if (!user) { setAuthOpen(true); return; }
    if (!canGenerate) {
      setError(tab === 'vision' ? 'Add a question or choose an analysis preset.' : 'Complete the required inputs before generating.');
      return;
    }
    setError(null); setBusy(true); setResult(null); setJob({ id: '', status: 'queued' });
    try {
      // For Enhance tab the model id encodes the operation mode directly
      const enhanceModeFromModel = tab === 'enhance'
        ? (model.id === 'codeformer' ? 'face-restore' : model.id === 'face-upscale' ? 'face-upscale' : 'upscale-4x') as 'upscale-4x' | 'face-restore' | 'face-upscale'
        : undefined;

      const { jobId } = await api.generate({
        kind: tab,
        prompt: prompt.trim(),
        model: model.name,
        presetId: preset?.id,
        presetPrompt: preset?.prompt,
        negative: [preset?.negative, negative].filter(Boolean).join(', '),
        width: ar.w,
        height: ar.h,
        seed: seed ? Number(seed) : undefined,
        initImage: initImage?.b64,
        sourceImage: tab === 'faceswap' ? sourceImage?.b64 : undefined,
        enhance: enhance && tab !== 'speak' && tab !== 'vision' && tab !== 'music' && tab !== 'enhance' && tab !== 'faceswap',
        editMode: tab === 'edit' ? editMode : undefined,
        enhanceMode: enhanceModeFromModel,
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
      {/* Tab bar */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="no-scrollbar flex gap-1 overflow-x-auto rounded-2xl bg-ink-850 p-1 hairline">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                'shrink-0 rounded-xl px-4 py-2 text-sm font-medium transition-colors',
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

          {/* Honest auto-routing badge: the system picks the optimal local backend */}
          {activeBackend && (
            <div className={cn(
              'flex items-start gap-2 rounded-xl px-3 py-2 text-xs hairline',
              activeBackend.real ? 'bg-emerald-500/10 text-emerald-300' : 'bg-amber-500/10 text-amber-300'
            )}>
              <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                <strong>Auto-optimized:</strong> runs locally as <strong>{activeBackend.model}</strong>
                {!activeBackend.real && ' (preview placeholder — no model for this kind yet)'}
                <span className="block text-[11px] opacity-70">{activeBackend.note}</span>
              </span>
            </div>
          )}

          {/* upload field */}
          {showUpload && (
            <UploadField
              initImage={initImage}
              onUpload={onUpload}
              onClear={clearInitImage}
              label={UPLOAD_LABEL[tab] ?? 'Upload image (optional)'}
            />
          )}
          {/* source face upload — only for faceswap */}
          {tab === 'faceswap' && (
            <UploadField
              initImage={sourceImage}
              onUpload={onUploadSource}
              onClear={clearSourceImage}
              label="Source face (required — the face to swap)"
            />
          )}

          {/* Edit mode selector — shown only on the Edit tab */}
          {tab === 'edit' && (
            <EditModeSelector value={editMode} onChange={setEditMode} />
          )}

          {/* prompt — hidden for vision when a preset is selected */}
          {!(tab === 'vision' && !!preset) && (
            <div>
              <label className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-zinc-400">
                {PROMPT_LABEL[tab] ?? 'Prompt'}
              </label>
              <textarea
                className="textarea h-28"
                placeholder={PROMPT_PLACEHOLDER[tab] ?? 'Describe what you want…'}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
              />
              {tab !== 'speak' && tab !== 'vision' && tab !== 'music' && tab !== 'faceswap' && (
                <button
                  type="button"
                  onClick={() => setEnhance((v) => !v)}
                  className={cn(
                    'mt-2 flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs transition-colors hairline',
                    enhance
                      ? 'bg-brand/10 border-brand/40 text-brand-glow'
                      : 'bg-transparent border-transparent text-zinc-500 hover:text-zinc-300'
                  )}
                >
                  <Wand2 className={cn('h-3.5 w-3.5 shrink-0', enhance && 'animate-pulse')} />
                  <span className="flex-1 text-left">Enhance prompt with local AI</span>
                  <span className={cn(
                    'h-4 w-7 rounded-full transition-colors relative flex-shrink-0',
                    enhance ? 'bg-brand' : 'bg-zinc-700'
                  )}>
                    <span className={cn(
                      'absolute top-0.5 h-3 w-3 rounded-full bg-white transition-transform',
                      enhance ? 'translate-x-3.5' : 'translate-x-0.5'
                    )} />
                  </span>
                </button>
              )}
            </div>
          )}

          {/* presets */}
          {presets.length > 0 && (
            <PresetPicker key={tab} presets={presets} value={presetId} onChange={setPresetId} tab={tab} />
          )}

          {/* aspect ratio — not for 3D, music, speak, vision, enhance */}
          {tab !== 'speak' && tab !== 'music' && tab !== 'threed' && tab !== 'vision' && tab !== 'enhance' && tab !== 'faceswap' && (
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

          {/* negative prompt — not for speak, music, vision, enhance */}
          {tab !== 'speak' && tab !== 'music' && tab !== 'vision' && tab !== 'enhance' && tab !== 'faceswap' && (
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

          {/* Advanced toggle — seed for reproducibility */}
          <details className="rounded-xl bg-ink-850 p-3 hairline">
            <summary className="cursor-pointer text-xs font-medium uppercase tracking-wide text-zinc-400">
              Advanced
            </summary>
            <div className="mt-2 space-y-2">
              <label className="block text-xs text-zinc-400">Seed (optional — same seed = same result)</label>
              <input
                className="input"
                type="number"
                min="0"
                max="999999999"
                placeholder="e.g. 42"
                value={seed}
                onChange={(e) => setSeed(e.target.value)}
              />
            </div>
          </details>

          <Button
            variant="gradient"
            size="lg"
            className="w-full"
            disabled={!canGenerate}
            loading={busy}
            onClick={generate}
          >
            <Sparkles className="h-4 w-4" />
            {busy ? (BUSY_MSG[tab] ?? 'Generating…') : `Generate · ${cost} ${cost === 1 ? 'credit' : 'credits'}`}
          </Button>
          {error && <p className="text-sm text-red-400">{error}</p>}
          {ready && !user && (
            <p className="text-center text-xs text-zinc-500">
              <button className="underline" onClick={() => setAuthOpen(true)}>Log in</button> to start generating.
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
            beforePreview={tab === 'enhance' ? initImage?.preview : undefined}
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

      <MediaLightbox asset={lightbox} onClose={() => setLightbox(null)} />
      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
    </div>
  );
}

/* ─────────────────────────── subcomponents ─────────────────────────────── */

function ModelSelect({ models, value, onChange }: { models: ModelDef[]; value: string; onChange: (id: string) => void }) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-zinc-400">Model</label>
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {models.map((m) => {
          const r = seedRand(m.id);
          const accent = m.accent || `hsl(${Math.floor(r() * 360)} 60% 38%)`;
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
                style={{ background: `linear-gradient(135deg, ${accent}cc, ${accent}55)` }}
              />
              <div className="bg-ink-850 p-2">
                <span className="truncate text-xs font-medium text-white block">{m.name}</span>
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

function PresetPicker({
  presets, value, onChange, tab,
}: { presets: Preset[]; value: string | null; onChange: (id: string | null) => void; tab: CreateTab }) {
  const cats = Array.from(new Set(presets.map((p) => p.category)));
  const [cat, setCat] = useState(cats[0]);
  const shown = presets.filter((p) => p.category === cat);

  const labelMap: Partial<Record<CreateTab, string>> = {
    image: 'Aesthetic preset',
    video: 'Motion / effect preset',
    music: 'Genre / mood preset',
    edit:  'Editing preset',
    threed: '3D style preset',
    vision: 'Analysis task',
  };

  return (
    <div>
      <label className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-zinc-400">
        {labelMap[tab] ?? 'Preset'}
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

type EditMode = 'img2img' | 'ipadapter' | 'controlnet-canny' | 'controlnet-depth' | 'controlnet-pose';

const EDIT_MODES: { id: EditMode; label: string; desc: string; Icon: React.ComponentType<{ className?: string }>; accent: string }[] = [
  { id: 'img2img',           label: 'Edit',      desc: 'Transform image with a text prompt (img2img)',             Icon: Wand2,   accent: 'from-violet-500/30 to-violet-500/5 border-violet-500/40 text-violet-300' },
  { id: 'ipadapter',         label: 'Style Ref', desc: 'Transfer subject/style from reference image (IP-Adapter)', Icon: Layers,  accent: 'from-cyan-500/30 to-cyan-500/5 border-cyan-500/40 text-cyan-300' },
  { id: 'controlnet-canny',  label: 'Edges',     desc: 'Guide composition from edge map (ControlNet Canny)',       Icon: Eye,     accent: 'from-amber-500/30 to-amber-500/5 border-amber-500/40 text-amber-300' },
  { id: 'controlnet-depth',  label: 'Depth',     desc: 'Guide from depth/3D structure (ControlNet Depth)',         Icon: Layers,  accent: 'from-emerald-500/30 to-emerald-500/5 border-emerald-500/40 text-emerald-300' },
  { id: 'controlnet-pose',   label: 'Pose',      desc: 'Match human body pose (ControlNet Pose)',                  Icon: User,    accent: 'from-pink-500/30 to-pink-500/5 border-pink-500/40 text-pink-300' },
];

export function EditModeSelector({ value, onChange }: { value: EditMode; onChange: (m: EditMode) => void }) {
  const active = EDIT_MODES.find((m) => m.id === value) ?? EDIT_MODES[0];
  return (
    <div>
      <label className="mb-2 block text-xs font-medium uppercase tracking-wide text-zinc-400">Edit mode</label>
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
        {EDIT_MODES.map(({ id, label, desc, Icon, accent }) => (
          <button
            key={id}
            onClick={() => onChange(id)}
            title={desc}
            className={cn(
              'shrink-0 flex flex-col items-center gap-1 rounded-xl border px-3 py-2 text-xs font-medium transition-all',
              value === id
                ? `bg-gradient-to-b ${accent}`
                : 'border-white/10 bg-ink-850 text-zinc-500 hover:border-white/20 hover:text-zinc-300'
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>
      <p className="mt-1.5 text-[11px] text-zinc-500">{active.desc}</p>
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
          <img src={initImage.preview} alt="upload" className="h-24 w-24 rounded-xl object-cover hairline" />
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
      <input ref={ref} type="file" accept="image/*" className="hidden" onChange={(e) => onUpload(e.target.files?.[0])} />
    </div>
  );
}

function OutputStage({
  tab, busy, job, result, aspect, onOpen, beforePreview,
}: {
  tab: CreateTab; busy: boolean; job: JobResult | null; result: Asset | null;
  aspect: { w: number; h: number }; onOpen: (a: Asset) => void;
  beforePreview?: string;
}) {
  const [sliderPct, setSliderPct] = useState(50);
  const containerRef = useRef<HTMLDivElement>(null);

  const onSliderMove = (e: React.MouseEvent) => {
    if (e.buttons !== 1) return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    setSliderPct(Math.max(5, Math.min(95, ((e.clientX - rect.left) / rect.width) * 100)));
  };

  const aspectStyle = tab === 'threed' || tab === 'vision' || tab === 'music' || tab === 'enhance'
    ? { aspectRatio: '4 / 3' }
    : { aspectRatio: `${aspect.w} / ${aspect.h}` };

  return (
    <div
      ref={containerRef}
      className="relative grid w-full place-items-center overflow-hidden rounded-2xl bg-ink-900 hairline"
      style={{ ...aspectStyle, maxHeight: '70vh' }}
      onMouseMove={onSliderMove}
    >
      {result && tab === 'enhance' && beforePreview ? (
        /* ── Before / After slider for Enhance ─────────────────────────────── */
        <div data-testid="media-result" className="relative h-full w-full cursor-col-resize overflow-hidden">
          {/* After (enhanced) — full width, bottom layer */}
          <img src={result.url} alt="enhanced" className="absolute inset-0 h-full w-full object-contain" />
          {/* Before (original) — clipped on the left side */}
          <div
            className="absolute inset-0 overflow-hidden"
            style={{ width: `${sliderPct}%` }}
          >
            <img src={beforePreview} alt="original" className="h-full w-full object-contain" style={{ width: `${10000 / sliderPct}%`, maxWidth: 'none' }} />
          </div>
          {/* Divider line */}
          <div
            className="absolute inset-y-0 w-0.5 bg-white shadow-[0_0_8px_rgba(255,255,255,0.8)]"
            style={{ left: `${sliderPct}%`, transform: 'translateX(-50%)' }}
          >
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-white shadow-lg">
              <svg className="h-4 w-4 text-black" viewBox="0 0 16 16" fill="currentColor">
                <path d="M5 3l-4 5 4 5V3zM11 3l4 5-4 5V3z" />
              </svg>
            </div>
          </div>
          {/* Labels */}
          <span className="absolute top-2 left-2 rounded bg-black/60 px-1.5 py-0.5 text-[10px] font-medium text-white/80 backdrop-blur-sm">BEFORE</span>
          <span className="absolute top-2 right-2 rounded bg-black/60 px-1.5 py-0.5 text-[10px] font-medium text-white/80 backdrop-blur-sm">4× ENHANCED</span>
        </div>
      ) : result ? (
        <button data-testid="media-result" className="h-full w-full" onClick={() => onOpen(result)}>
          <MediaThumb asset={result} />
        </button>
      ) : busy ? (
        <div className="flex flex-col items-center gap-3 text-center">
          <Spinner className="h-7 w-7" />
          <div className="text-sm text-zinc-300">
            {job?.status === 'queued' && 'Queued…'}
            {job?.status === 'running' && (BUSY_MSG[tab] ?? 'Generating…')}
          </div>
          <div className="text-xs text-zinc-500">{TIME_HINT[tab]}</div>
        </div>
      ) : (
        <div className="px-8 text-center text-zinc-600">
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <Sparkles className="mx-auto mb-2 h-8 w-8" />
            Your {tab === 'threed' ? '3D model' : tab === 'vision' ? 'analysis' : 'generation'} will appear here.
          </motion.div>
        </div>
      )}
    </div>
  );
}

function MediaThumb({ asset }: { asset: Asset }) {
  const type = mediaType(asset.url);
  if (type === 'video') {
    return <video src={asset.url} poster={asset.poster} muted loop autoPlay playsInline className="h-full w-full object-cover" />;
  }
  if (type === 'audio') {
    return (
      <div className="relative flex h-full w-full flex-col items-center justify-center gap-3 overflow-hidden bg-gradient-to-br from-brand/30 to-ink-900 p-4">
        {asset.poster && <img src={asset.poster} alt={asset.prompt} className="absolute inset-0 h-full w-full object-cover opacity-40" />}
        <audio src={asset.url} controls preload="none" className="relative z-10 w-full max-w-[280px]" onClick={(e) => e.stopPropagation()} />
      </div>
    );
  }
  if (type === 'model') {
    return <div className="h-full w-full" onClick={(e) => e.stopPropagation()}><Model3D src={asset.url} /></div>;
  }
  return <img src={asset.url} alt={asset.prompt} className="h-full w-full object-cover" />;
}
