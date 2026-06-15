import { cn } from '@/lib/utils';

export function Avatar({
  name,
  hue = 260,
  size = 32,
  className,
}: {
  name: string;
  hue?: number;
  size?: number;
  className?: string;
}) {
  const initial = (name || '?').trim().charAt(0).toUpperCase();
  return (
    <span
      className={cn('grid place-items-center rounded-full font-semibold text-white ring-1 ring-white/10', className)}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.42,
        background: `linear-gradient(135deg, hsl(${hue} 70% 45%), hsl(${(hue + 40) % 360} 70% 35%))`,
      }}
    >
      {initial}
    </span>
  );
}
