import {
  Camera,
  Check,
  Film,
  Globe,
  Megaphone,
  Palette,
  Sparkles,
} from 'lucide-react';
import type { ServiceItem } from '../types';
import { Reveal } from './Reveal';

interface ServicesSectionProps {
  services: ServiceItem[];
  onSelectService: (serviceTitle: string) => void;
}

function ServiceIcon({ icon, colorClass }: { icon: ServiceItem['icon']; colorClass: string }) {
  const cls = `h-5 w-5 ${colorClass}`;
  switch (icon) {
    case 'globe':
      return <Globe className={cls} aria-hidden="true" />;
    case 'megaphone':
      return <Megaphone className={cls} aria-hidden="true" />;
    case 'palette':
      return <Palette className={cls} aria-hidden="true" />;
    case 'camera':
      return <Camera className={cls} aria-hidden="true" />;
    case 'sparkles':
      return <Sparkles className={cls} aria-hidden="true" />;
    case 'film':
    default:
      return <Film className={cls} aria-hidden="true" />;
  }
}

export function ServicesSection({ services, onSelectService }: ServicesSectionProps) {
  return (
    <section id="services" className="border-b border-white/[0.06] py-20 md:py-28">
      <div className="mx-auto max-w-6xl px-6">
        <Reveal>
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div className="max-w-xl">
              <p className="text-xs font-medium tracking-[0.14em] text-fuchsia-300">
                Capabilities
              </p>
              <h2
                className="font-display mt-3 text-3xl font-semibold tracking-tight text-white md:text-4xl"
                style={{ textWrap: 'balance' }}
              >
                Focused on two things that move brands forward.
              </h2>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-zinc-400 md:text-right">
              Short-form film crafted for attention, paired with fast, modern websites built for trust and conversion.
            </p>
          </div>
        </Reveal>

        <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {services.map((service, idx) => {
            const isWide = services.length >= 3 && idx === services.length - 1 && services.length % 2 === 1;
            const num = String(idx + 1).padStart(2, '0');
            const themes = [
              {
                card: 'border-fuchsia-500/20 bg-gradient-to-br from-fuchsia-950/20 via-[#0b0b14] to-[#0a0a12] hover:border-fuchsia-400/55',
                iconBox: 'border-fuchsia-400/40 bg-gradient-to-br from-fuchsia-600/30 to-violet-600/30',
                iconColor: 'text-fuchsia-300',
                check: 'text-fuchsia-400',
                btn: 'bg-gradient-to-r from-fuchsia-600 to-violet-600 text-white hover:brightness-110',
                numText: 'text-fuchsia-300',
              },
              {
                card: 'border-emerald-500/20 bg-gradient-to-br from-emerald-950/20 via-[#0b0b14] to-[#0a0a12] hover:border-emerald-400/55',
                iconBox: 'border-emerald-400/40 bg-gradient-to-br from-emerald-600/30 to-cyan-600/30',
                iconColor: 'text-emerald-300',
                check: 'text-emerald-400',
                btn: 'bg-gradient-to-r from-emerald-500 to-cyan-500 text-[#031f16] hover:brightness-110',
                numText: 'text-emerald-300',
              },
              {
                card: 'border-amber-500/20 bg-gradient-to-br from-amber-950/20 via-[#0b0b14] to-[#0a0a12] hover:border-amber-400/55',
                iconBox: 'border-amber-400/40 bg-gradient-to-br from-amber-500/30 to-rose-500/30',
                iconColor: 'text-amber-300',
                check: 'text-amber-400',
                btn: 'bg-gradient-to-r from-amber-500 to-rose-500 text-[#1c0c02] hover:brightness-110',
                numText: 'text-amber-300',
              },
            ];
            const theme = themes[idx % themes.length];
            return (
              <Reveal
                key={service.id}
                delayMs={idx * 70}
                className={isWide ? 'lg:col-span-2' : ''}
              >
                <article
                  className={`card-interactive group flex h-full flex-col justify-between rounded-2xl border p-7 md:p-9 ${theme.card}`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-4">
                      <div
                        className={`flex h-12 w-12 items-center justify-center rounded-xl border shadow-inner shadow-white/10 transition-transform duration-300 group-hover:scale-110 ${theme.iconBox}`}
                      >
                        <ServiceIcon icon={service.icon} colorClass={theme.iconColor} />
                      </div>
                      <span className={`font-mono text-xs font-semibold tabular-nums ${theme.numText}`}>
                        {num}
                      </span>
                    </div>

                    <h3 className="font-display mt-6 text-2xl font-semibold tracking-tight text-white">
                      {num}. {service.title}
                    </h3>

                    <p className="mt-3 max-w-2xl text-sm leading-relaxed text-zinc-300 md:text-[15px]">
                      {service.summary}
                    </p>

                    {service.idealFor.length > 0 && (
                      <p className="mt-4 text-xs text-zinc-400">
                        <span className="font-medium text-zinc-300">Built for:</span>{' '}
                        {service.idealFor.join(' · ')}
                      </p>
                    )}

                    <ul
                      className={`mt-7 grid gap-x-6 gap-y-3 border-t border-white/[0.06] pt-6 ${
                        isWide ? 'sm:grid-cols-2 lg:grid-cols-3' : 'sm:grid-cols-2'
                      }`}
                    >
                      {service.features.map((feat) => (
                        <li key={feat} className="flex items-center gap-2.5 text-sm text-zinc-200">
                          <Check className={`h-4 w-4 shrink-0 ${theme.check}`} aria-hidden="true" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-8 pt-2">
                    <button
                      type="button"
                      onClick={() => onSelectService(service.title)}
                      className={`dock-item inline-flex min-h-[40px] cursor-pointer items-center whitespace-nowrap rounded-full px-5 py-2 text-xs font-semibold shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 ${theme.btn}`}
                    >
                      Request {service.title}
                    </button>
                  </div>
                </article>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
