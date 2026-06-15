import { Link } from 'react-router-dom';

const COLUMNS: { title: string; links: { label: string; to: string }[] }[] = [
  {
    title: 'Create',
    links: [
      { label: 'Soul', to: '/create?tab=image' },
      { label: 'Video', to: '/create?tab=video' },
      { label: 'Speak', to: '/create?tab=speak' },
      { label: 'Viral Presets', to: '/create?tab=video' },
    ],
  },
  {
    title: 'Explore',
    links: [
      { label: 'Community', to: '/explore' },
      { label: 'My Library', to: '/library' },
      { label: 'Pricing', to: '/pricing' },
    ],
  },
  {
    title: 'Models',
    links: [
      { label: 'Soul 2.0', to: '/create?tab=image' },
      { label: 'Seedance 2.0', to: '/create?tab=video' },
      { label: 'Sora 2', to: '/create?tab=video' },
      { label: 'Kling 2.5', to: '/create?tab=video' },
    ],
  },
  {
    title: 'Company',
    links: [
      { label: 'About', to: '/' },
      { label: 'Trust & Safety', to: '/' },
      { label: 'Terms', to: '/' },
    ],
  },
];

export function Footer() {
  return (
    <footer className="mt-24 border-t border-white/[0.06]">
      <div className="container-hf py-14">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-5">
          <div className="col-span-2 md:col-span-1">
            <div className="flex items-center gap-2 font-semibold">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-white font-bold text-black">H</span>
              Higgsfield
            </div>
            <p className="mt-3 max-w-[200px] text-sm text-zinc-500">
              Turn ideas, images, and prompts into cinematic AI videos and hyper-real photos.
            </p>
          </div>
          {COLUMNS.map((c) => (
            <div key={c.title}>
              <h4 className="mb-3 text-sm font-semibold text-white">{c.title}</h4>
              <ul className="space-y-2">
                {c.links.map((l) => (
                  <li key={l.label}>
                    <Link to={l.to} className="text-sm text-zinc-500 transition-colors hover:text-zinc-200">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-12 flex flex-col items-start justify-between gap-3 border-t border-white/[0.06] pt-6 text-xs text-zinc-600 sm:flex-row sm:items-center">
          <span>© {new Date().getFullYear()} Higgsfield (clone). Built locally with ComfyUI + Ollama.</span>
          <span>A faithful functional study build — not affiliated with Higgsfield AI.</span>
        </div>
      </div>
    </footer>
  );
}
