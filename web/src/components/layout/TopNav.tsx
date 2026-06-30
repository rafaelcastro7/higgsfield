import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu, X, Zap } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/store/auth';
import { Avatar } from './Avatar';

const NAV_LEFT = [
  { to: '/explore',            label: 'Explore'  },
  { to: '/create?tab=image',   label: 'Image'    },
  { to: '/create?tab=video',   label: 'Video'    },
  { to: '/create?tab=music',   label: 'Music'    },
  { to: '/create?tab=edit',    label: 'Edit'     },
  { to: '/create?tab=threed',  label: '3D'       },
  { to: '/create?tab=speak',   label: 'Speak'    },
  { to: '/create?tab=vision',  label: 'Vision'   },
  { to: '/create?tab=faceswap',label: 'FaceSwap'  },
  { to: '/create?tab=enhance', label: 'Enhance'  },
];

export function TopNav() {
  const { user } = useAuth();
  const [mobile, setMobile] = useState(false);
  const [menu, setMenu] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-white/[0.06] bg-ink-950/80 backdrop-blur-xl">
      <div className="container-hf flex h-14 items-center gap-6">
        <Link to="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-white font-bold text-black">
            H
          </span>
          <span className="hidden text-[15px] sm:block">Higgsfield</span>
        </Link>

        <nav className="hidden items-center gap-0.5 md:flex">
          {NAV_LEFT.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              className={({ isActive }) =>
                cn(
                  'rounded-lg px-3 py-1.5 text-sm transition-colors',
                  isActive ? 'text-white' : 'text-zinc-400 hover:text-white'
                )
              }
            >
              {n.label}
            </NavLink>
          ))}
          <span className="mx-1 h-4 w-px bg-white/10" />
          <NavLink
            to="/create"
            className="flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-semibold text-[#c8f000] transition-colors hover:text-[#d8ff20]"
          >
            <Zap className="h-3.5 w-3.5" /> Supercomputer
          </NavLink>
        </nav>

        <div className="ml-auto flex items-center gap-3">
          {user && (
            <div className="relative">
              <button onClick={() => setMenu((v) => !v)}>
                <Avatar name={user.name} hue={user.avatarHue} />
              </button>
              {menu && (
                <div
                  className="absolute right-0 mt-2 w-48 rounded-xl bg-ink-850 hairline p-1.5 text-sm shadow-xl"
                  onMouseLeave={() => setMenu(false)}
                >
                  <div className="px-3 py-2 text-zinc-400">
                    <div className="truncate text-white">{user.name}</div>
                    <div className="truncate text-xs">{user.email}</div>
                  </div>
                  <MenuItem to="/library" onClick={() => setMenu(false)}>My Library</MenuItem>
                  <MenuItem to="/profile" onClick={() => setMenu(false)}>Profile</MenuItem>
                </div>
              )}
            </div>
          )}
          <button className="md:hidden" onClick={() => setMobile((v) => !v)}>
            {mobile ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobile && (
        <nav className="border-t border-white/[0.06] px-4 py-2 md:hidden">
          {NAV_LEFT.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              onClick={() => setMobile(false)}
              className="block rounded-lg px-3 py-2.5 text-sm text-zinc-300 hover:bg-white/5"
            >
              {n.label}
            </NavLink>
          ))}
        </nav>
      )}

    </header>
  );
}

function MenuItem({ to, children, onClick }: { to: string; children: React.ReactNode; onClick: () => void }) {
  return (
    <Link to={to} onClick={onClick} className="block rounded-lg px-3 py-2 text-zinc-300 hover:bg-white/5">
      {children}
    </Link>
  );
}
