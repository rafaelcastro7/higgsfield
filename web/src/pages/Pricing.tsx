import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge, Pill } from '@/components/ui/primitives';
import { cn, formatCredits } from '@/lib/utils';

interface Tier {
  id: string;
  name: string;
  monthly: number; // USD / mo
  credits: number; // credits / mo (Free = one-time grant)
  tagline: string;
  features: string[];
  cta: string;
  popular?: boolean;
}

const TIERS: Tier[] = [
  {
    id: 'free',
    name: 'Free',
    monthly: 0,
    credits: 50,
    tagline: 'Kick the tires.',
    cta: 'Get started',
    features: [
      '50 starter credits',
      'Soul image generation',
      'Community gallery access',
      'Standard generation queue',
      'Watermarked exports',
    ],
  },
  {
    id: 'basic',
    name: 'Basic',
    monthly: 9,
    credits: 450,
    tagline: 'For regular creators.',
    cta: 'Upgrade',
    features: [
      '450 credits / month',
      'Soul images + Cinematic video',
      'Speak talking avatars',
      'No watermarks',
      'HD exports',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    monthly: 29,
    credits: 1500,
    tagline: 'For serious output.',
    cta: 'Upgrade',
    popular: true,
    features: [
      '1,500 credits / month',
      'Everything in Basic',
      'All 100+ camera motions',
      'Priority generation queue',
      'Commercial license',
      'Canvas workflow chaining',
    ],
  },
  {
    id: 'ultimate',
    name: 'Ultimate',
    monthly: 99,
    credits: 6000,
    tagline: 'For studios & teams.',
    cta: 'Upgrade',
    features: [
      '6,000 credits / month',
      'Everything in Pro',
      'Highest priority + dedicated GPU',
      '4K exports',
      'Extended commercial license',
      'Early access to new models',
    ],
  },
];

const FAQ: { q: string; a: string }[] = [
  {
    q: 'What is a credit?',
    a: 'Credits are spent per generation. An image costs 1 credit, a talking-avatar Speak clip costs 3, and a cinematic video costs 8.',
  },
  {
    q: 'Do unused credits roll over?',
    a: 'Monthly credits refresh at the start of each billing cycle. Higher tiers include a larger monthly allowance.',
  },
  {
    q: 'Can I change plans later?',
    a: 'Yes — upgrade or downgrade anytime. Changes take effect on your next billing cycle.',
  },
  {
    q: 'Is there a commercial license?',
    a: 'Pro and Ultimate include a commercial license so you can use generated media in client and brand work.',
  },
];

function yearlyMonthly(monthly: number): number {
  // 20% off annual, displayed as a per-month figure billed yearly
  return Math.round((monthly * 12 * 0.8) / 12);
}

export default function Pricing() {
  const [yearly, setYearly] = useState(false);
  const navigate = useNavigate();

  return (
    <div className="container-hf py-10 sm:py-16">
      <div className="text-center">
        <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-5xl">
          Pricing that scales with you
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-sm text-zinc-400 sm:text-base">
          Start free. Upgrade when you need more credits, higher quality, and priority speed.
        </p>

        {/* billing toggle */}
        <div className="mt-7 inline-flex items-center gap-2 rounded-full bg-ink-900 hairline p-1">
          <Pill active={!yearly} onClick={() => setYearly(false)}>
            Monthly
          </Pill>
          <Pill active={yearly} onClick={() => setYearly(true)}>
            Yearly
            <span className="ml-1.5 rounded-full bg-brand/20 px-1.5 py-0.5 text-[10px] font-semibold text-brand-glow">
              Save 20%
            </span>
          </Pill>
        </div>
      </div>

      {/* tiers */}
      <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
        {TIERS.map((t) => {
          const price = t.monthly === 0 ? 0 : yearly ? yearlyMonthly(t.monthly) : t.monthly;
          return (
            <div
              key={t.id}
              className={cn(
                'relative flex flex-col rounded-2xl bg-ink-850 p-6',
                t.popular ? 'ring-2 ring-brand glow-ring' : 'hairline'
              )}
            >
              {t.popular && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <Badge tone="new">Most popular</Badge>
                </div>
              )}

              <div className="flex items-baseline justify-between">
                <h2 className="text-lg font-semibold text-white">{t.name}</h2>
              </div>
              <p className="mt-1 text-sm text-zinc-400">{t.tagline}</p>

              <div className="mt-5 flex items-end gap-1">
                <span className="text-4xl font-bold tracking-tight text-white">${price}</span>
                <span className="pb-1 text-sm text-zinc-500">
                  {t.monthly === 0 ? 'forever' : yearly ? '/mo billed yearly' : '/mo'}
                </span>
              </div>

              <div className="mt-1 text-xs text-zinc-500">
                {t.monthly === 0
                  ? `${formatCredits(t.credits)} credits to start`
                  : `${formatCredits(t.credits)} credits / month`}
              </div>

              <ul className="mt-6 flex-1 space-y-2.5">
                {t.features.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-sm text-zinc-300">
                    <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-brand-glow" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>

              <Button
                className="mt-6 w-full"
                variant={t.popular ? 'gradient' : t.monthly === 0 ? 'secondary' : 'primary'}
                onClick={() => navigate('/create')}
              >
                {t.cta}
              </Button>
            </div>
          );
        })}
      </div>

      <p className="mt-6 text-center text-xs text-zinc-500">
        Runs on local GPU — credits are simulated for this build.
      </p>

      {/* FAQ */}
      <div className="mx-auto mt-16 max-w-2xl">
        <h2 className="text-center text-2xl font-semibold tracking-tight text-white">
          Frequently asked questions
        </h2>
        <div className="mt-6 space-y-3">
          {FAQ.map((item) => (
            <div key={item.q} className="rounded-2xl bg-ink-900 hairline p-5">
              <h3 className="text-sm font-semibold text-white">{item.q}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">{item.a}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
