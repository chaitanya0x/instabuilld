import { Instagram, Lock, MessageCircle } from 'lucide-react';
import type { ContactInfo } from '../types';
import { buildWhatsAppHref, safeHref } from '../lib/safeUrl';
import { PWAInstallButton } from './PWAInstallButton';

interface FooterProps {
  contact: ContactInfo;
  onNavigateSection: (id: string) => void;
  onOpenAdmin?: () => void;
}

export function Footer({ contact, onNavigateSection, onOpenAdmin }: FooterProps) {
  const year = new Date().getFullYear();
  const instagramLink = safeHref(contact.instagramUrl);
  const whatsappLink = buildWhatsAppHref(
    contact.whatsapp,
    'Hi Instant Cuts! I would like to book a project.',
  );

  return (
    <footer className="border-t border-white/[0.1] bg-[#070b1e]/70 py-14 backdrop-blur-xl">
      <div className="mx-auto max-w-6xl px-6">
        <div className="flex flex-col justify-between gap-10 md:flex-row md:items-start">
          <div>
            <p className="font-display text-xl font-semibold tracking-tight text-white">
              Instant Cuts
            </p>
            <p className="mt-2 max-w-xs text-sm text-zinc-400">
              Professional Reels &amp; Business Websites built for modern brands and startups.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <PWAInstallButton variant="subtle" label="Install App Shortcut" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-10 sm:gap-16">
            <div>
              <h3 className="text-xs font-semibold tracking-[0.12em] text-zinc-300">
                Quick Links
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-zinc-400">
                {[
                  { id: 'services', label: 'Services' },
                  { id: 'pricing', label: 'Pricing' },
                  { id: 'work', label: 'Portfolio' },
                  { id: 'contact', label: 'Contact' },
                ].map((link) => (
                  <li key={link.id}>
                    <button
                      type="button"
                      onClick={() => onNavigateSection(link.id)}
                      className="cursor-pointer transition-colors hover:text-white"
                    >
                      {link.label}
                    </button>
                  </li>
                ))}
                {onOpenAdmin && (
                  <li>
                    <button
                      type="button"
                      onClick={onOpenAdmin}
                      className="inline-flex cursor-pointer items-center gap-1.5 text-zinc-400 transition-colors hover:text-cyan-300"
                    >
                      <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Admin Login</span>
                    </button>
                  </li>
                )}
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold tracking-[0.12em] text-zinc-300">
                Connect
              </h3>
              <div className="mt-4 flex flex-col items-start gap-3">
                {whatsappLink && (
                  <a
                    href={whatsappLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Chat on WhatsApp"
                    className="group inline-flex items-center gap-2.5 text-sm text-zinc-300 transition-colors hover:text-emerald-300"
                  >
                    <span className="btn-emerald-interactive flex h-9 w-9 items-center justify-center rounded-full border border-emerald-400/40">
                      <MessageCircle className="h-4 w-4 fill-current" aria-hidden="true" />
                    </span>
                    <span>WhatsApp</span>
                  </a>
                )}
                {instagramLink && (
                  <a
                    href={instagramLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Visit Instagram (${contact.instagramHandle})`}
                    className="group inline-flex items-center gap-2.5 text-sm text-zinc-300 transition-colors hover:text-pink-300"
                  >
                    <span className="btn-instagram-gradient flex h-9 w-9 items-center justify-center rounded-full border border-pink-400/40 text-white">
                      <Instagram className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span>{contact.instagramHandle}</span>
                  </a>
                )}
                <a
                  href={`mailto:${encodeURIComponent(contact.email)}`}
                  className="text-xs text-zinc-400 transition-colors hover:text-cyan-300"
                >
                  {contact.email}
                </a>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col justify-between gap-4 border-t border-white/[0.06] pt-6 text-xs text-zinc-500 sm:flex-row sm:items-center">
          <p>© {year} Instant Cuts. All rights reserved.</p>
          <p>{contact.city}</p>
        </div>
      </div>
    </footer>
  );
}
