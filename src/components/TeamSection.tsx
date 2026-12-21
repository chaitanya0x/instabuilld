import {
  ArrowRight,
  Camera,
  Code2,
  Film,
  Globe,
  Instagram,
  Wrench,
} from 'lucide-react';
import type { ContactInfo } from '../types';
import { safeHref } from '../lib/safeUrl';
import { Reveal } from './Reveal';

const CHAITANYA_PHOTO_URL = '/assets/aistudio/chaith_9fdc7d4f.jpeg';
const WEB_BUILDER_PHOTO_URL = '/assets/aistudio/don_b652458a.jpeg';

interface TeamSectionProps {
  contact: ContactInfo;
  onBookShoot: () => void;
  onBookWebsite: () => void;
}

export function TeamSection({ contact, onBookShoot, onBookWebsite }: TeamSectionProps) {
  const instagramLink = safeHref(contact.instagramUrl);

  return (
    <section id="team" className="border-b border-white/[0.06] py-20 md:py-28">
      <div className="mx-auto max-w-6xl px-6">
        <Reveal>
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-xl">
              <p className="text-xs font-medium tracking-[0.14em] text-amber-300">
                Behind Instant Cuts
              </p>
              <h2
                className="font-display mt-3 text-3xl font-semibold tracking-tight text-white md:text-4xl"
                style={{ textWrap: 'balance' }}
              >
                Meet the creators powering every reel and website.
              </h2>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-zinc-400 md:text-right">
              Filming, editing, Instagram posting, and custom web builds—handled directly by our in-house duo.
            </p>
          </div>
        </Reveal>

        {/* Side-by-side creator cards */}
        <div className="mt-12 grid grid-cols-1 gap-8 md:grid-cols-2">
          {/* Card 1: Chaitanya — Reel Editor, Filmmaker & Instagram Manager */}
          <Reveal delayMs={40}>
            <article className="card-interactive group flex h-full flex-col overflow-hidden rounded-3xl border border-fuchsia-500/25 bg-gradient-to-br from-fuchsia-950/20 via-[#0b0b14] to-[#0a0a12] p-4 sm:p-5 hover:border-cyan-400/50">
              <div className="aspect-[4/5] w-full overflow-hidden rounded-2xl border border-white/15 bg-[#f4f4f6]">
                <img
                  src={CHAITANYA_PHOTO_URL}
                  alt="Chaitanya — Reel Editor, Content Filmmaker, and Instagram Posting at Instant Cuts"
                  className="h-full w-full object-cover object-top transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                  loading="lazy"
                  referrerPolicy="no-referrer"
                />
              </div>

              <div className="flex flex-1 flex-col justify-between pt-6">
                <div>
                  <h3 className="font-display text-2xl font-semibold tracking-tight text-white">
                    Chaitanya
                  </h3>
                  <p className="mt-1.5 text-xs font-medium text-cyan-300">
                    Reel Editor <span className="text-zinc-600" aria-hidden="true">·</span> Content Filmmaker{' '}
                    <span className="text-zinc-600" aria-hidden="true">·</span> Instagram Posting
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-zinc-300">
                    Films every shoot on location, edits punchy cinematic reels, and manages
                    end-to-end Instagram posting to keep your brand active and engaging.
                  </p>

                  <ul className="mt-5 grid grid-cols-1 gap-2.5 border-t border-white/[0.06] pt-4 text-xs text-zinc-200 sm:grid-cols-3">
                    <li className="flex items-center gap-2">
                      <Camera className="h-4 w-4 shrink-0 text-cyan-300" aria-hidden="true" />
                      <span>Filming</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Film className="h-4 w-4 shrink-0 text-fuchsia-300" aria-hidden="true" />
                      <span>Reel Editing</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Instagram className="h-4 w-4 shrink-0 text-pink-300" aria-hidden="true" />
                      <span>Instagram</span>
                    </li>
                  </ul>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={onBookShoot}
                    className="btn-cyan-interactive inline-flex min-h-[42px] cursor-pointer items-center gap-2 whitespace-nowrap rounded-full px-5 py-2 text-xs font-semibold"
                  >
                    <span>Book a Reel Shoot</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  {instagramLink && (
                    <a
                      href={instagramLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="dock-item btn-instagram-gradient inline-flex min-h-[42px] items-center gap-2 whitespace-nowrap rounded-full border border-pink-300/35 px-5 py-2 text-xs font-semibold text-white"
                    >
                      <Instagram className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{contact.instagramHandle}</span>
                    </a>
                  )}
                </div>
              </div>
            </article>
          </Reveal>

          {/* Card 2: Web Designer, Builder & Professional Tools Owner */}
          <Reveal delayMs={110}>
            <article className="card-interactive group flex h-full flex-col overflow-hidden rounded-3xl border border-emerald-500/25 bg-gradient-to-br from-emerald-950/20 via-[#0b0b14] to-[#0a0a12] p-4 sm:p-5 hover:border-amber-400/50">
              <div className="aspect-[4/5] w-full overflow-hidden rounded-2xl border border-white/15 bg-[#f4f4f6]">
                <img
                  src={WEB_BUILDER_PHOTO_URL}
                  alt="Web Designer, Builder, and Professional Tools Owner at Instant Cuts"
                  className="h-full w-full object-cover object-top transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                  loading="lazy"
                  referrerPolicy="no-referrer"
                />
              </div>

              <div className="flex flex-1 flex-col justify-between pt-6">
                <div>
                  <h3 className="font-display text-2xl font-semibold tracking-tight text-white">
                    Web Designer &amp; Builder
                  </h3>
                  <p className="mt-1.5 text-xs font-medium text-emerald-300">
                    Website Design <span className="text-zinc-600" aria-hidden="true">·</span> Development{' '}
                    <span className="text-zinc-600" aria-hidden="true">·</span> Professional Tools Owner
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-zinc-300">
                    Designs and builds fast, modern business websites and manages the studio’s
                    professional creative and production toolkit for sharp, reliable delivery.
                  </p>

                  <ul className="mt-5 grid grid-cols-1 gap-2.5 border-t border-white/[0.06] pt-4 text-xs text-zinc-200 sm:grid-cols-3">
                    <li className="flex items-center gap-2">
                      <Globe className="h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
                      <span>Web Design</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Code2 className="h-4 w-4 shrink-0 text-sky-300" aria-hidden="true" />
                      <span>Web Builder</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Wrench className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
                      <span>Pro Tools</span>
                    </li>
                  </ul>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={onBookWebsite}
                    className="btn-emerald-interactive inline-flex min-h-[42px] cursor-pointer items-center gap-2 whitespace-nowrap rounded-full px-5 py-2 text-xs font-semibold"
                  >
                    <span>Start a Website</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
