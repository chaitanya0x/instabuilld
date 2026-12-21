import type { WhyChooseItem } from '../types';
import { Reveal } from './Reveal';

interface WhyChooseSectionProps {
  items: WhyChooseItem[];
}

export function WhyChooseSection({ items }: WhyChooseSectionProps) {
  return (
    <section className="border-b border-white/[0.06] py-20 md:py-28">
      <div className="mx-auto max-w-6xl px-6">
        <Reveal>
          <div className="max-w-xl">
            <p className="text-xs font-medium tracking-[0.14em] text-blue-400">
              Why Instant Cuts
            </p>
            <h2
              className="font-display mt-3 text-3xl font-semibold tracking-tight text-white md:text-4xl"
              style={{ textWrap: 'balance' }}
            >
              Crafted for speed, clarity, and lasting trust.
            </h2>
          </div>
        </Reveal>

        <div className="mt-12 grid grid-cols-1 gap-x-8 gap-y-10 border-t border-white/[0.09] pt-10 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((item, idx) => {
            const accents = [
              { num: 'text-cyan-400', hover: 'hover:border-cyan-500/35 hover:bg-cyan-950/15' },
              { num: 'text-emerald-400', hover: 'hover:border-emerald-500/35 hover:bg-emerald-950/15' },
              { num: 'text-pink-400', hover: 'hover:border-pink-500/35 hover:bg-pink-950/15' },
              { num: 'text-amber-400', hover: 'hover:border-amber-500/35 hover:bg-amber-950/15' },
              { num: 'text-violet-400', hover: 'hover:border-violet-500/35 hover:bg-violet-950/15' },
              { num: 'text-sky-400', hover: 'hover:border-sky-500/35 hover:bg-sky-950/15' },
              { num: 'text-teal-400', hover: 'hover:border-teal-500/35 hover:bg-teal-950/15' },
              { num: 'text-rose-400', hover: 'hover:border-rose-500/35 hover:bg-rose-950/15' },
            ];
            const a = accents[idx % accents.length];
            return (
              <Reveal key={item.id} delayMs={(idx % 4) * 50}>
                <div
                  className={`group flex flex-col gap-2.5 rounded-xl border border-transparent p-3.5 -m-3.5 transition-all duration-300 hover:-translate-y-1 ${a.hover}`}
                >
                  <span className={`font-mono text-xs font-semibold tabular-nums ${a.num}`}>
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <h3 className="font-display text-lg font-semibold tracking-tight text-white">
                    {item.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-zinc-400">
                    {item.description}
                  </p>
                </div>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
