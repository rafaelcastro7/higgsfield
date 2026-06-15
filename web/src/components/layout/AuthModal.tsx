import { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/store/auth';

export function AuthModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { login, signup, loading, error } = useAuth();
  const [mode, setMode] = useState<'login' | 'signup'>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (mode === 'signup') await signup(email, password, name || email.split('@')[0]);
      else await login(email, password);
      onClose();
    } catch {
      /* error shown from store */
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={mode === 'signup' ? 'Create your account' : 'Welcome back'}>
      <p className="-mt-2 mb-4 text-sm text-zinc-400">
        {mode === 'signup'
          ? 'Start with 50 free credits. No card required.'
          : 'Log in to continue creating.'}
      </p>
      <form onSubmit={submit} className="space-y-3">
        {mode === 'signup' && (
          <Field label="Name">
            <input
              className="input" value={name} onChange={(e) => setName(e.target.value)}
              placeholder="Your name" autoComplete="name"
            />
          </Field>
        )}
        <Field label="Email">
          <input
            className="input" type="email" required value={email}
            onChange={(e) => setEmail(e.target.value)} placeholder="you@email.com" autoComplete="email"
          />
        </Field>
        <Field label="Password">
          <input
            className="input" type="password" required minLength={4} value={password}
            onChange={(e) => setPassword(e.target.value)} placeholder="••••••••"
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
          />
        </Field>
        {error && <p className="text-sm text-red-400">{error}</p>}
        <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full">
          {mode === 'signup' ? 'Create account' : 'Log in'}
        </Button>
      </form>
      <div className="mt-4 text-center text-sm text-zinc-400">
        {mode === 'signup' ? 'Already have an account?' : 'New to Higgsfield?'}{' '}
        <button
          onClick={() => setMode(mode === 'signup' ? 'login' : 'signup')}
          className="font-medium text-white underline-offset-4 hover:underline"
        >
          {mode === 'signup' ? 'Log in' : 'Sign up'}
        </button>
      </div>
    </Modal>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-zinc-400">{label}</span>
      {children}
    </label>
  );
}
