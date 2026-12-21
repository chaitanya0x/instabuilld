import { useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Instagram,
  Mail,
  MapPin,
  MessageCircle,
  Send,
} from 'lucide-react';
import type { ContactInfo } from '../types';
import { buildWhatsAppHref, safeHref } from '../lib/safeUrl';
import { Reveal } from './Reveal';

interface ContactSectionProps {
  contact: ContactInfo;
  preselectedService?: string;
  serviceOptions: string[];
}

export function ContactSection({
  contact,
  preselectedService,
  serviceOptions,
}: ContactSectionProps) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [service, setService] = useState(serviceOptions[0] || 'Cinematic Reels');
  const [budget, setBudget] = useState('₹499 – ₹2,499');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (preselectedService) {
      setService(preselectedService);
      setSubmitted(false);
    }
  }, [preselectedService]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    if (!name.trim() || !phone.trim() || !email.trim() || !message.trim()) {
      setError('Please fill in your name, phone, email, and project message.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please provide a valid email address.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim(),
          email: email.trim(),
          businessName: businessName.trim(),
          service: service.trim(),
          budget: budget.trim(),
          message: message.trim(),
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setError(json.error || 'Could not send your enquiry. Please try again.');
        return;
      }
      setSubmitted(true);
      setName('');
      setPhone('');
      setEmail('');
      setBusinessName('');
      setMessage('');
    } catch {
      setError('Network error. Please try again or reach out via WhatsApp.');
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappLink = buildWhatsAppHref(
    contact.whatsapp,
    'Hi Instant Cuts! I would like to discuss a project.',
  );
  const instagramLink = safeHref(contact.instagramUrl);
  const safeMapUrl = safeHref(contact.mapUrl);
  const safeMapEmbed = safeHref(contact.mapEmbedUrl);

  const combinedServices = Array.from(
    new Set([
      ...serviceOptions,
      'Professional Reel (₹499)',
      'Monthly Reel Package (₹799)',
      'Business Website (₹2,499)',
      'Product Advertisement',
      'Digital Branding',
    ]),
  );

  return (
    <section id="contact" className="py-20 md:py-28">
      <div className="mx-auto max-w-6xl px-6">
        <Reveal>
          <div className="max-w-xl">
            <p className="text-xs font-medium tracking-[0.14em] text-blue-400">
              Start a Project
            </p>
            <h2
              className="font-display mt-3 text-3xl font-semibold tracking-tight text-white md:text-4xl"
              style={{ textWrap: 'balance' }}
            >
              Tell us what you are building next.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-zinc-400 md:text-[15px]">
              Share your brief and our team will respond promptly with timelines and next steps.
            </p>
          </div>
        </Reveal>

        <div className="mt-12 grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Contact Form */}
          <Reveal className="lg:col-span-7">
            <div className="rounded-2xl border border-white/[0.08] bg-[#0c0c12] p-7 md:p-9">
              {submitted ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <CheckCircle2 className="h-10 w-10 text-blue-400" aria-hidden="true" />
                  <h3 className="font-display mt-4 text-2xl font-semibold text-white">
                    Enquiry Received
                  </h3>
                  <p className="mt-2 max-w-md text-sm text-zinc-400">
                    Thank you for reaching out to Instant Cuts. We have logged your brief and will reply via WhatsApp or email shortly.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSubmitted(false)}
                    className="mt-7 cursor-pointer rounded-lg border border-white/15 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
                  >
                    Send Another Enquiry
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <div>
                      <label htmlFor="ic-name" className="mb-1.5 block text-xs font-medium text-zinc-300">
                        Name *
                      </label>
                      <input
                        id="ic-name"
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Your full name"
                        className="h-11 w-full rounded-lg border border-white/10 bg-[#08080c] px-3.5 text-sm text-white placeholder-zinc-600 focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="ic-phone" className="mb-1.5 block text-xs font-medium text-zinc-300">
                        Phone / WhatsApp *
                      </label>
                      <input
                        id="ic-phone"
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98765 43210"
                        className="h-11 w-full rounded-lg border border-white/10 bg-[#08080c] px-3.5 text-sm text-white placeholder-zinc-600 focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <div>
                      <label htmlFor="ic-email" className="mb-1.5 block text-xs font-medium text-zinc-300">
                        Email *
                      </label>
                      <input
                        id="ic-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@brand.com"
                        className="h-11 w-full rounded-lg border border-white/10 bg-[#08080c] px-3.5 text-sm text-white placeholder-zinc-600 focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="ic-business" className="mb-1.5 block text-xs font-medium text-zinc-300">
                        Business Name
                      </label>
                      <input
                        id="ic-business"
                        type="text"
                        value={businessName}
                        onChange={(e) => setBusinessName(e.target.value)}
                        placeholder="Your brand or company"
                        className="h-11 w-full rounded-lg border border-white/10 bg-[#08080c] px-3.5 text-sm text-white placeholder-zinc-600 focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <div>
                      <label htmlFor="ic-service" className="mb-1.5 block text-xs font-medium text-zinc-300">
                        Required Service *
                      </label>
                      <select
                        id="ic-service"
                        value={service}
                        onChange={(e) => setService(e.target.value)}
                        className="h-11 w-full cursor-pointer rounded-lg border border-white/10 bg-[#08080c] px-3.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                      >
                        {combinedServices.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="ic-budget" className="mb-1.5 block text-xs font-medium text-zinc-300">
                        Estimated Budget
                      </label>
                      <select
                        id="ic-budget"
                        value={budget}
                        onChange={(e) => setBudget(e.target.value)}
                        className="h-11 w-full cursor-pointer rounded-lg border border-white/10 bg-[#08080c] px-3.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                      >
                        <option value="₹499 – ₹2,499">₹499 – ₹2,499</option>
                        <option value="₹2,500 – ₹7,500">₹2,500 – ₹7,500</option>
                        <option value="₹7,500 – ₹15,000">₹7,500 – ₹15,000</option>
                        <option value="₹15,000+">₹15,000+</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="ic-message" className="mb-1.5 block text-xs font-medium text-zinc-300">
                      Project Details *
                    </label>
                    <textarea
                      id="ic-message"
                      rows={4}
                      required
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Tell us about your reels, website goals, reference style, or launch date..."
                      className="w-full rounded-lg border border-white/10 bg-[#08080c] px-3.5 py-3 text-sm text-white placeholder-zinc-600 focus:border-blue-500 focus:outline-none"
                    />
                  </div>

                  {error && (
                    <p role="alert" className="text-sm font-medium text-red-400">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn-brand-gradient inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-full px-7 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                    {submitting ? 'Sending Enquiry...' : 'Send Enquiry'}
                  </button>
                </form>
              )}
            </div>
          </Reveal>

          {/* Direct Channels & Location Card */}
          <Reveal delayMs={80} className="flex flex-col gap-6 lg:col-span-5">
            <div className="rounded-2xl border border-white/[0.08] bg-[#0c0c12] p-7">
              <h3 className="font-display text-lg font-semibold text-white">
                Direct Channels
              </h3>
              <p className="mt-1.5 text-sm text-zinc-400">
                Prefer a quick chat? Reach our team directly on your preferred channel.
              </p>

              <div className="mt-6 flex flex-col gap-3">
                {whatsappLink && (
                  <a
                    href={whatsappLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-emerald-interactive flex min-h-[46px] items-center justify-between rounded-xl px-4 py-3 text-sm font-semibold"
                  >
                    <span className="flex items-center gap-3">
                      <MessageCircle className="h-4 w-4" aria-hidden="true" />
                      WhatsApp Us
                    </span>
                    <span className="tabular-nums text-xs opacity-90">
                      {contact.phone}
                    </span>
                  </a>
                )}

                {instagramLink && (
                  <a
                    href={instagramLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="dock-item btn-instagram-gradient flex min-h-[46px] items-center justify-between rounded-xl border border-pink-300/35 px-4 py-3 text-sm font-semibold text-white"
                  >
                    <span className="flex items-center gap-3">
                      <Instagram className="h-4 w-4" aria-hidden="true" />
                      Instagram
                    </span>
                    <span className="truncate text-xs opacity-95">
                      {contact.instagramHandle}
                    </span>
                  </a>
                )}

                <a
                  href={`mailto:${encodeURIComponent(contact.email)}`}
                  className="btn-cyan-interactive flex min-h-[46px] items-center justify-between rounded-xl px-4 py-3 text-sm font-semibold"
                >
                  <span className="flex items-center gap-3">
                    <Mail className="h-4 w-4" aria-hidden="true" />
                    Email
                  </span>
                  <span className="truncate text-xs opacity-90">{contact.email}</span>
                </a>
              </div>

              <div className="mt-6 space-y-2.5 border-t border-white/[0.06] pt-5 text-xs text-zinc-400">
                <div className="flex items-center gap-2.5">
                  <MapPin className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
                  {safeMapUrl ? (
                    <a
                      href={safeMapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline-offset-4 transition-colors hover:text-amber-300 hover:underline"
                    >
                      {contact.city}
                    </a>
                  ) : (
                    <span>
                      {contact.address}, {contact.city}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2.5">
                  <Clock className="h-4 w-4 shrink-0 text-cyan-400" aria-hidden="true" />
                  <span>{contact.hours}</span>
                </div>
              </div>
            </div>

            {/* Map Embed / Studio Location Card */}
            <div className="flex-1 overflow-hidden rounded-2xl border border-amber-500/20 bg-[#0c0c12]">
              {safeMapEmbed ? (
                <iframe
                  title="Instant Cuts studio location map"
                  src={safeMapEmbed}
                  className="h-60 w-full border-0 grayscale invert-[0.9] contrast-[1.05] lg:h-full"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              ) : (
                <div className="relative flex h-56 flex-col justify-between overflow-hidden bg-gradient-to-br from-amber-950/25 via-[#0b0b14] to-[#06060b] p-6 lg:h-full">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:32px_32px]"
                  />
                  <div className="relative flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                      <MapPin className="h-4 w-4" aria-hidden="true" />
                      <span>Studio Location</span>
                    </div>
                  </div>
                  <div className="relative">
                    <p className="font-display text-lg font-semibold text-white">
                      {contact.city}
                    </p>
                    <p className="mt-1 text-xs text-zinc-400">
                      Available for on-site shoots in {contact.address} and remote projects worldwide.
                    </p>
                    {safeMapUrl && (
                      <a
                        href={safeMapUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-amber-interactive mt-4 inline-flex min-h-[42px] items-center gap-2 rounded-full px-5 py-2 text-xs font-semibold"
                      >
                        <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                        Open in Google Maps
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
