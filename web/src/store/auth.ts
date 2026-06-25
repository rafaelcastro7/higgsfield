import { create } from 'zustand';
import { api, getToken, setToken, type User } from '@/lib/api';

interface AuthState {
  user: User | null;
  loading: boolean;
  ready: boolean; // initial session check done
  error: string | null;
  init: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string, name: string) => Promise<void>;
  logout: () => void;
  setCredits: (n: number) => void;
  refresh: () => Promise<void>;
}

export const useAuth = create<AuthState>((set, get) => ({
  user: null,
  loading: false,
  ready: false,
  error: null,

  init: async () => {
    if (!getToken()) {
      // Auto guest-login so the app works without registration
      try {
        const { token, user } = await api.guest();
        setToken(token);
        set({ user, ready: true });
      } catch {
        set({ ready: true });
      }
      return;
    }
    try {
      const { user } = await api.me();
      set({ user, ready: true });
    } catch {
      // Token stale (BFF restarted) — fall through to guest login so the app
      // keeps working locally without requiring the user to do anything.
      setToken(null);
      try {
        const { token, user } = await api.guest();
        setToken(token);
        set({ user, ready: true });
      } catch {
        set({ user: null, ready: true });
      }
    }
  },

  login: async (email, password) => {
    set({ loading: true, error: null });
    try {
      const { token, user } = await api.login(email, password);
      setToken(token);
      set({ user, loading: false });
    } catch (e) {
      set({ loading: false, error: (e as Error).message });
      throw e;
    }
  },

  signup: async (email, password, name) => {
    set({ loading: true, error: null });
    try {
      const { token, user } = await api.signup(email, password, name);
      setToken(token);
      set({ user, loading: false });
    } catch (e) {
      set({ loading: false, error: (e as Error).message });
      throw e;
    }
  },

  logout: () => {
    setToken(null);
    set({ user: null });
  },

  setCredits: (n) => {
    const u = get().user;
    if (u) set({ user: { ...u, credits: n } });
  },

  refresh: async () => {
    if (!getToken()) return;
    try {
      const { user } = await api.me();
      set({ user });
    } catch {
      /* ignore */
    }
  },
}));
