import { Check } from 'lucide-react';
import type { PricingPlan } from '../types';
import { formatPrice } from '../lib/safeUrl';
import { Reveal } from './Reveal';

interface PricingSectionProps {
  plans: PricingPlan[];
  onChoosePlan: (plan: PricingPlan) => void;
}

export function PricingSection({ plans, onChoosePlan }: PricingSectionProps) {
  return (
    <section id="pricing" className="relative overflow-hidden border-b border-white/[0.06] py-20 md:py-28">
      <div
        aria-hidden="true"
        className="royal-glow-soft pointer-events-none absolute left-1/2 top-0 h-[420px] w-[720px] -translate-x-1/2"
      />

      <div className="relative mx-auto max-w-6xl px-6">
        <Reveal>
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-medium tracking-[0.14em] text-blue-400">
              Pricing
            </p>
            <h2
              className="font-display mt-3 text-3xl font-semibold tracking-tight text-white md:text-4xl"
              style={{ textWrap: 'balance' }}
            >
              Transparent rates designed for growing brands.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-zinc-400 md:text-[15px]">
              Clear deliverables, fast turnaround, and zero surprise fees. Choose a package to start your brief.
            </p>
          </div>
        </Reveal>

        <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {plans.map((plan, idx) => (
            <Reveal key={plan.id} delayMs={idx * 70}>
              <article
                className={`flex h-full flex-col justify-between rounded-2xl border p-7 transition-all duration-300 md:p-8 ${
                  plan.featured
                    ? 'border-blue-500/60 bg-gradient-to-b from-blue-950/35 via-[#0e0e18] to-[#0c0c12]'
                    : 'border-white/[0.08] bg-[#0c0c12] hover:border-white/20'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-lg font-semibold text-white">
                      {plan.name}
                    </h3>
                    {plan.featured && (
                      <span className="text-xs font-semibold text-blue-400">
                        Most Popular
                      </span>
                    )}
                  </div>

                  <p className="mt-2.5 text-sm leading-relaxed text-zinc-400">
                    {plan.description}
                  </p>

                  <div className="mt-6 flex items-baseline gap-2 border-b border-white/[0.07] pb-6">
                    <span className="font-display tabular-nums text-4xl font-semibold tracking-tight text-white">
                      {formatPrice(plan.price, plan.currency)}
                    </span>
                    <span className="text-xs font-medium text-zinc-400">
                      / {plan.unitLabel}
                    </span>
                  </div>

                  <ul className="mt-6 space-y-3">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2.5 text-sm text-zinc-200">
                        <Check
                          className={`mt-0.5 h-4 w-4 shrink-0 ${
                            plan.featured ? 'text-blue-400' : 'text-zinc-400'
                          }`}
                          aria-hidden="true"
                        />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => onChoosePlan(plan)}
                  className={`mt-8 flex min-h-[44px] w-full cursor-pointer items-center justify-center whitespace-nowrap rounded-lg px-5 py-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
                    plan.featured
                      ? 'bg-blue-600 text-white hover:bg-blue-500'
                      : 'border border-white/15 bg-white/[0.04] text-white hover:border-white/30 hover:bg-white/[0.1]'
                  }`}
                >
                  {plan.ctaLabel}
                </button>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
