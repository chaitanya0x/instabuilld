import { ArrowRight, Check } from 'lucide-react';
import type { HeroContent, PricingPlan } from '../types';
import { formatPrice } from '../lib/safeUrl';

interface HeroSectionProps {
  hero: HeroContent;
  pricing: PricingPlan[];
  onNavigateSection: (id: string) => void;
  onChoosePlan: (plan: PricingPlan) => void;
}

export function HeroSection({
  hero,
  pricing,
  onNavigateSection,
  onChoosePlan,
}: HeroSectionProps) {
  return (
    <section
      id="top"
      className="relative overflow-hidden border-b border-white/[0.08] pb-16 pt-28 md:pb-24 md:pt-36"
    >
      {/* Bold drifting royal blue & violet ambient atmosphere */}
      <div
        aria-hidden="true"
        className="royal-glow animate-ambient pointer-events-none absolute inset-x-0 top-0 h-[640px]"
      />

      <div className="relative mx-auto max-w-6xl px-6">
        {/* Centered typographic focal anchor */}
        <div className="mx-auto max-w-3xl text-center">
          <p className="animate-fade-up text-xs font-semibold tracking-[0.16em] text-indigo-300">
            {hero.kicker}
          </p>

          <h1
            className="animate-fade-up font-display mt-5 font-semibold tracking-tight text-white"
            style={{
              fontSize: 'clamp(2.4rem, 5.2vw, 4.25rem)',
              lineHeight: 1.05,
              textWrap: 'balance',
              animationDelay: '60ms',
            }}
          >
            {(() => {
              const words = hero.headline.trim().split(/\s+/);
              if (words.length >= 3) {
                const lead = words.slice(0, -2).join(' ');
                const tail = words.slice(-2).join(' ');
                return (
                  <>
                    {lead}{' '}
                    <span className="text-brand-gradient">{tail}</span>
                  </>
                );
              }
              return hero.headline;
            })()}
          </h1>

          <p
            className="animate-fade-up mx-auto mt-6 max-w-xl text-base leading-relaxed text-zinc-300 md:text-lg"
            style={{ animationDelay: '130ms' }}
          >
            {hero.subheading}
          </p>

          <div
            className="animate-fade-up mt-9 flex flex-wrap items-center justify-center gap-4"
            style={{ animationDelay: '190ms' }}
          >
            <button
              type="button"
              onClick={() => onNavigateSection('pricing')}
              className="btn-brand-gradient group inline-flex min-h-[46px] cursor-pointer items-center gap-2 whitespace-nowrap rounded-full px-7 py-3 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400"
            >
              View Pricing
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
            </button>
            <button
              type="button"
              onClick={() => onNavigateSection('contact')}
              className="btn-cyan-interactive inline-flex min-h-[46px] cursor-pointer items-center whitespace-nowrap rounded-full px-7 py-3 text-sm font-semibold backdrop-blur-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              Contact Us
            </button>
          </div>
        </div>

        {/* Individual pricing list featured directly at website entrance */}
        <div
          id="pricing"
          className="animate-fade-up relative mt-14 scroll-mt-24 md:mt-16"
          style={{ animationDelay: '250ms' }}
        >
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold tracking-[0.16em] text-cyan-300">
                Packages &amp; Pricing
              </p>
              <h2 className="font-display mt-1.5 text-2xl font-semibold tracking-tight text-white md:text-3xl">
                Choose the plan that fits your brand.
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigateSection('work')}
              className="cursor-pointer whitespace-nowrap text-xs font-semibold text-amber-300 underline underline-offset-4 transition-colors hover:text-amber-200 md:text-sm"
            >
              Explore Selected Work
            </button>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {pricing.map((plan, idx) => {
              const isCyan = !plan.featured && idx === 0;
              const isEmerald = !plan.featured && idx >= 2;
              const priceColor = plan.featured
                ? 'text-brand-gradient'
                : isEmerald
                  ? 'text-emerald-300'
                  : 'text-cyan-300';
              const checkColor = plan.featured
                ? 'text-pink-400'
                : isEmerald
                  ? 'text-emerald-400'
                  : 'text-cyan-400';
              const cardBorder = plan.featured
                ? 'featured-card-frame'
                : isEmerald
                  ? 'border border-emerald-500/25 bg-gradient-to-b from-emerald-950/20 via-[#0b0b14]/92 to-[#090912]/95 hover:border-emerald-400/55'
                  : isCyan
                    ? 'border border-cyan-500/25 bg-gradient-to-b from-cyan-950/20 via-[#0b0b14]/92 to-[#090912]/95 hover:border-cyan-400/55'
                    : 'border border-white/[0.1] bg-[#0b0b14]/88 hover:border-indigo-400/45';
              const btnClass = plan.featured
                ? 'btn-brand-gradient text-white'
                : isEmerald
                  ? 'btn-emerald-interactive'
                  : 'btn-cyan-interactive';

              return (
                <article
                  key={plan.id}
                  className={`card-interactive flex h-full flex-col justify-between rounded-2xl p-7 backdrop-blur-xl md:p-8 ${cardBorder}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-lg font-semibold text-white">
                        {plan.name}
                      </h3>
                      {plan.featured && (
                        <span className="text-xs font-semibold text-pink-300">
                          Most Popular
                        </span>
                      )}
                    </div>

                    <p className="mt-2.5 text-sm leading-relaxed text-zinc-400">
                      {plan.description}
                    </p>

                    <div className="mt-6 flex items-baseline gap-2 border-b border-white/[0.09] pb-6">
                      <span
                        className={`font-display tabular-nums text-4xl font-semibold tracking-tight ${priceColor}`}
                      >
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
                            className={`mt-0.5 h-4 w-4 shrink-0 ${checkColor}`}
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
                    className={`mt-8 flex min-h-[44px] w-full cursor-pointer items-center justify-center whitespace-nowrap rounded-full px-5 py-3 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 ${btnClass}`}
                  >
                    {plan.ctaLabel}
                  </button>
                </article>
              );
            })}
          </div>
        </div>

        {/* Full-width 4-column statistics row with distinct accent hues */}
        <div className="mt-12 grid grid-cols-2 gap-y-8 border-t border-white/[0.09] pt-10 md:grid-cols-4 md:gap-x-8">
          {hero.stats.map((stat, idx) => {
            const statColors = [
              'text-cyan-300',
              'text-emerald-300',
              'text-amber-300',
              'text-pink-300',
            ];
            return (
              <div
                key={`${stat.label}-${idx}`}
                className="group flex flex-col gap-1 md:border-r md:border-white/[0.07] md:pr-6 md:last:border-r-0"
              >
                <span
                  className={`font-display tabular-nums text-2xl font-semibold tracking-tight md:text-3xl ${
                    statColors[idx % statColors.length]
                  }`}
                >
                  {stat.value}
                </span>
                <span className="text-xs font-medium text-zinc-300 md:text-sm">
                  {stat.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Subtle vibrant multi-hue marquee ribbon */}
      <div
        aria-hidden="true"
        className="mt-16 overflow-hidden border-y border-white/[0.08] bg-gradient-to-r from-cyan-950/20 via-purple-950/25 to-rose-950/20 py-3.5"
      >
        <div className="animate-marquee flex items-center gap-10 whitespace-nowrap text-xs font-semibold tracking-[0.16em] text-zinc-300">
          {[0, 1].map((loopIdx) => (
            <div key={loopIdx} className="flex items-center gap-10">
              <span>Cinematic Instagram Reels</span>
              <span className="text-pink-400">·</span>
              <span>Commercial Video Editing</span>
              <span className="text-cyan-400">·</span>
              <span>Brand Promotions</span>
              <span className="text-amber-400">·</span>
              <span>Product Advertisements</span>
              <span className="text-emerald-400">·</span>
              <span>Startup Websites</span>
              <span className="text-violet-400">·</span>
              <span>Digital Branding</span>
              <span className="text-rose-400">·</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
