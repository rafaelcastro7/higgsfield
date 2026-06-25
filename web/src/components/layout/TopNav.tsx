import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Coins, Menu, Sparkles, X, Zap } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn, formatCredits } from '@/lib/utils';
import { useAuth } from '@/store/auth';
import { AuthModal } from './AuthModal';
import { Avatar } from './Avatar';

const NAV_LEFT = [
  { to: '/explore',          label: 'Explore' },
  { to: '/create?tab=image', label: 'Image'   },
  { to: '/create?tab=video', label: 'Video'   },
  { to: '/create?tab=music', label: 'Music'   },
  { to: '/create?tab=edit',  label: 'Edit'    },
  { to: '/create?tab=threed', label: '3D'     },
];

const NAV_RIGHT = [
  { to: '/pricing', label: 'Pricing' },
];

export function TopNav() {
  const { user, logout } = useAuth();
  const [authOpen, setAuthOpen] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [menu, setMenu] = useState(false);
  const navigate = useNavigate();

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
          {user ? (
            <>
              <Link
                to="/pricing"
                className="hidden items-center gap-1.5 rounded-full bg-ink-800 px-3 py-1.5 text-sm text-zinc-200 hover:bg-ink-700 sm:flex"
                title="Credits"
              >
                <Coins className="h-4 w-4 text-amber-300" />
                {formatCredits(user.credits)}
              </Link>
              <Button size="sm" variant="gradient" onClick={() => navigate('/pricing')}>
                <Sparkles className="h-4 w-4" /> Upgrade
              </Button>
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
                    <button
                      onClick={() => { setMenu(false); logout(); navigate('/'); }}
                      className="w-full rounded-lg px-3 py-2 text-left text-zinc-300 hover:bg-white/5"
                    >
                      Log out
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <Link
                to="/pricing"
                className="hidden items-center gap-1 rounded-full border border-white/10 px-3 py-1.5 text-sm text-zinc-300 hover:border-white/25 hover:text-white sm:flex"
              >
                Pricing
              </Link>
              <Button size="sm" variant="ghost" onClick={() => setAuthOpen(true)}>
                Log in
              </Button>
              <Button size="sm" variant="primary" onClick={() => setAuthOpen(true)}>
                Sign up
              </Button>
            </>
          )}
          <button className="md:hidden" onClick={() => setMobile((v) => !v)}>
            {mobile ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobile && (
        <nav className="border-t border-white/[0.06] px-4 py-2 md:hidden">
          {[...NAV_LEFT, ...NAV_RIGHT].map((n) => (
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

      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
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
