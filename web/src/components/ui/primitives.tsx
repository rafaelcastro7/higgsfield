import { cn } from '@/lib/utils';
import { Loader2 } from 'lucide-react';

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('rounded-2xl bg-ink-850 hairline overflow-hidden', className)}
      {...props}
    />
  );
}

export function Badge({
  className,
  children,
  tone = 'default',
}: {
  className?: string;
  children: React.ReactNode;
  tone?: 'default' | 'new' | 'pro';
}) {
  const tones = {
    default: 'bg-white/10 text-zinc-200',
    new: 'bg-brand/20 text-brand-glow border border-brand/30',
    pro: 'bg-amber-400/15 text-amber-300 border border-amber-400/20',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide',
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn('h-5 w-5 animate-spin text-zinc-400', className)} />;
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton rounded-xl', className)} />;
}

export function Pill({
  active,
  children,
  className,
  ...props
}: { active?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className={cn(
        'whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm transition-colors',
        active ? 'bg-white text-black' : 'bg-ink-800 text-zinc-300 hover:bg-ink-700 hover:text-white',
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}
