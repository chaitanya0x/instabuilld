import { Instagram, MessageCircle } from 'lucide-react';
import type { ContactInfo } from '../types';
import { buildWhatsAppHref, safeHref } from '../lib/safeUrl';

interface FloatingActionsProps {
  contact: ContactInfo;
}

export function FloatingActions({ contact }: FloatingActionsProps) {
  const whatsappLink = buildWhatsAppHref(
    contact.whatsapp,
    'Hi Instant Cuts! I would like to book a project.',
  );
  const instagramLink = safeHref(contact.instagramUrl);

  return (
    <div
      className="dock-shell fixed bottom-4 right-4 z-30 flex flex-col items-center gap-2 rounded-full p-2 md:bottom-6 md:right-6"
      aria-label="Quick contact actions"
    >
      {whatsappLink && (
        <a
          href={whatsappLink}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Chat on WhatsApp (${contact.phone})`}
          title="Chat on WhatsApp"
          className="dock-item group relative flex h-11 w-11 items-center justify-center rounded-full border border-emerald-300/40 bg-gradient-to-br from-[#2ee872] to-[#16a34a] text-[#03190b] shadow-lg shadow-emerald-950/60 hover:shadow-emerald-500/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
        >
          <MessageCircle className="h-5 w-5 fill-current" aria-hidden="true" />
          <span className="pointer-events-none absolute right-14 hidden whitespace-nowrap rounded-lg border border-white/15 bg-[#0c0c16]/95 px-2.5 py-1 text-[11px] font-semibold text-white opacity-0 shadow-lg backdrop-blur-md transition-opacity duration-200 group-hover:opacity-100 md:block">
            WhatsApp
          </span>
        </a>
      )}
      {instagramLink && (
        <a
          href={instagramLink}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Visit Instagram (${contact.instagramHandle})`}
          title={`Instagram ${contact.instagramHandle}`}
          className="dock-item btn-instagram-gradient group relative flex h-11 w-11 items-center justify-center rounded-full border border-pink-300/45 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400"
        >
          <Instagram className="h-5 w-5" aria-hidden="true" />
          <span className="pointer-events-none absolute right-14 hidden whitespace-nowrap rounded-lg border border-white/15 bg-[#0c0c16]/95 px-2.5 py-1 text-[11px] font-semibold text-white opacity-0 shadow-lg backdrop-blur-md transition-opacity duration-200 group-hover:opacity-100 md:block">
            {contact.instagramHandle}
          </span>
        </a>
      )}
    </div>
  );
}
