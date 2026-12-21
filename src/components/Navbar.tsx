import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';

const LOGO_URL = '/assets/aistudio/WhatsApp_Image_2026-12-21_at_12.42.21_PM_51a8c724.jpeg';

interface NavbarProps {
  onNavigateSection: (id: string) => void;
  onOpenAdmin: () => void;
}

const NAV_LINKS = [
  { id: 'pricing', label: 'Pricing' },
  { id: 'work', label: 'Portfolio' },
  { id: 'services', label: 'Services' },
  { id: 'contact', label: 'Contact' },
];

export function Navbar({ onNavigateSection, onOpenAdmin }: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleLinkClick = (id: string) => {
    setMobileOpen(false);
    onNavigateSection(id);
  };

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 transition-all duration-300 ${
        scrolled || mobileOpen
          ? 'border-b border-white/[0.12] bg-[#090d22]/75 backdrop-blur-2xl'
          : 'border-b border-transparent bg-transparent'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-6 md:gap-8">
        {/* Zone 1: Single-element brand wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            handleLinkClick('top');
          }}
          className="font-display whitespace-nowrap shrink-0 text-lg font-semibold tracking-tight text-white transition-transform duration-200 hover:scale-[1.03] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          Instant <span className="text-brand-gradient">Cuts</span>
        </a>

        {/* Zone 2: Glassmorphic dock navigation bar */}
        <nav
          aria-label="Primary navigation"
          className="dock-shell hidden items-center gap-1 rounded-full px-2 py-1.5 md:flex"
        >
          {NAV_LINKS.map((link) => (
            <button
              key={link.id}
              type="button"
              onClick={() => handleLinkClick(link.id)}
              className="dock-item whitespace-nowrap shrink-0 cursor-pointer rounded-full px-4 py-1.5 text-sm font-medium text-zinc-200 hover:bg-white/[0.1] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
            >
              {link.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: Bold gradient CTA & top-right logo trigger for Admin Portal */}
        <div className="flex shrink-0 items-center gap-3">
          <button
            type="button"
            onClick={() => handleLinkClick('contact')}
            className="btn-brand-gradient hidden cursor-pointer whitespace-nowrap shrink-0 rounded-full px-4 py-2 text-xs font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 md:inline-flex"
          >
            Book a Project
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onOpenAdmin();
            }}
            aria-label="Instant Cuts Admin Portal"
            title="Admin Portal"
            className="dock-item h-10 w-10 shrink-0 cursor-pointer overflow-hidden rounded-full ring-2 ring-purple-500/45 shadow-md shadow-purple-950/60 hover:ring-blue-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
          >
            <img
              src={LOGO_URL}
              alt="Instant Cuts logo"
              className="h-full w-full object-cover"
              referrerPolicy="no-referrer"
            />
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="dock-item inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/[0.04] text-white hover:bg-white/10 md:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <div className="border-t border-white/[0.1] bg-[#090d22]/92 px-6 pb-6 pt-4 backdrop-blur-2xl md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            {NAV_LINKS.map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => handleLinkClick(link.id)}
                className="flex min-h-[44px] items-center rounded-xl px-3 text-left text-base font-medium text-zinc-200 transition-all duration-200 hover:bg-white/[0.08] hover:text-white active:scale-[0.98]"
              >
                {link.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => handleLinkClick('contact')}
              className="btn-brand-gradient mt-3 flex min-h-[44px] items-center justify-center rounded-xl px-4 py-2.5 text-sm font-semibold text-white"
            >
              Book a Project
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
