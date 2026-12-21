import { Star } from 'lucide-react';
import type { TestimonialItem } from '../types';
import { getInitials, safeHref } from '../lib/safeUrl';
import { MediaFrame } from './MediaFrame';
import { Reveal } from './Reveal';

interface TestimonialsSectionProps {
  testimonials: TestimonialItem[];
}

export function TestimonialsSection({ testimonials }: TestimonialsSectionProps) {
  return (
    <section className="border-b border-white/[0.06] py-20 md:py-28">
      <div className="mx-auto max-w-6xl px-6">
        <Reveal>
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-xl">
              <p className="text-xs font-medium tracking-[0.14em] text-blue-400">
                Client Feedback
              </p>
              <h2
                className="font-display mt-3 text-3xl font-semibold tracking-tight text-white md:text-4xl"
                style={{ textWrap: 'balance' }}
              >
                Trusted by founders, creators, and local brands.
              </h2>
            </div>
          </div>
        </Reveal>

        <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
          {testimonials.map((item, idx) => {
            const safeAvatar = safeHref(item.avatarUrl);
            return (
              <Reveal key={item.id} delayMs={idx * 70}>
                <figure className="card-interactive flex h-full flex-col justify-between rounded-2xl border border-white/[0.1] bg-[#0b0b14] p-7">
                  <div>
                    <div
                      className="flex items-center gap-1 text-amber-400"
                      aria-label={`${item.rating} out of 5 stars`}
                    >
                      {Array.from({ length: Math.min(5, Math.max(1, item.rating)) }).map((_, s) => (
                        <Star key={s} className="h-4 w-4 fill-amber-400 text-amber-400" aria-hidden="true" />
                      ))}
                    </div>
                    <blockquote className="mt-5 text-[15px] leading-relaxed text-zinc-200">
                      “{item.quote}”
                    </blockquote>
                  </div>

                  <figcaption className="mt-7 flex items-center gap-3.5 border-t border-white/[0.06] pt-5">
                    {safeAvatar ? (
                      <MediaFrame
                        src={safeAvatar}
                        alt={item.name}
                        className="h-11 w-11 shrink-0 rounded-full border border-white/10"
                      />
                    ) : (
                      <div
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-blue-500/30 bg-blue-600/15 text-xs font-semibold text-blue-300"
                        aria-hidden="true"
                      >
                        {getInitials(item.name)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-white">
                        {item.name}
                      </div>
                      <div className="truncate text-xs text-zinc-400">
                        {item.role}
                        {item.business ? ` · ${item.business}` : ''}
                      </div>
                    </div>
                  </figcaption>
                </figure>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
