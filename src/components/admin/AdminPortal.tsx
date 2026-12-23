import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Bell,
  CheckCircle2,
  CreditCard,
  FolderKanban,
  Home,
  Inbox,
  LayoutDashboard,
  Layers,
  Lock,
  LogOut,
  Mail,
  MessageSquareQuote,
  MoreHorizontal,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AdminStatus,
  ContactInfo,
  HeroContent,
  InquiryItem,
  PricingPlan,
  PublicAnalytics,
  ServiceItem,
  SiteData,
  TestimonialItem,
} from '../../types';
import { buildWhatsAppHref, formatDisplayDate, formatPrice } from '../../lib/safeUrl';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { MediaFrame } from '../MediaFrame';
import { PWAInstallButton } from '../PWAInstallButton';
import { AdminNotificationsPanel } from './AdminNotificationsPanel';
import { MediaUploader } from './MediaUploader';
import { ProjectsTab } from './ProjectsTab';

type AdminTab =
  | 'overview'
  | 'projects'
  | 'services'
  | 'pricing'
  | 'testimonials'
  | 'homepage'
  | 'inquiries'
  | 'contact';

const LOGO_URL = '/assets/aistudio/WhatsApp_Image_2026-12-21_at_12.42.21_PM_51a8c724.jpeg';

interface AdminPortalProps {
  token: string | null;
  onTokenChange: (token: string | null) => void;
  siteData: SiteData;
  onSiteUpdated: (site: SiteData) => void;
  cloudInitialized?: boolean;
  starterProjects?: SiteData['projects'];
  startInNewProject?: boolean;
  initialTab?: 'overview' | 'projects' | 'inquiries';
  onGoHome: () => void;
}

function playNotificationChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(990, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.14, ctx.currentTime + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
    osc.onended = () => {
      void ctx.close();
    };
  } catch {
    // Ignore audio context autoplay restrictions
  }
}

const TABS: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'inquiries', label: 'Orders', icon: Inbox },
  { id: 'projects', label: 'Projects', icon: FolderKanban },
  { id: 'pricing', label: 'Pricing', icon: CreditCard },
  { id: 'services', label: 'Services', icon: Layers },
  { id: 'testimonials', label: 'Testimonials', icon: MessageSquareQuote },
  { id: 'homepage', label: 'Homepage', icon: Home },
  { id: 'contact', label: 'Contact', icon: Mail },
];

const MOBILE_PRIMARY_TABS: AdminTab[] = ['overview', 'inquiries', 'projects', 'pricing'];
const MOBILE_MORE_TABS: AdminTab[] = ['services', 'testimonials', 'homepage', 'contact'];

export function AdminPortal({
  token,
  onTokenChange,
  siteData,
  onSiteUpdated,
  cloudInitialized = false,
  starterProjects = [],
  startInNewProject = false,
  initialTab,
  onGoHome,
}: AdminPortalProps) {
  const [authStatus, setAuthStatus] = useState<AdminStatus>({
    configured: true,
    source: 'claimed',
    hasSecurityQuestion: true,
    securityQuestion: 'What is your name?',
  });
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSuccess, setAuthSuccess] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const [securityAnswer, setSecurityAnswer] = useState('');
  const [newResetPassword, setNewResetPassword] = useState('');
  const [confirmResetPassword, setConfirmResetPassword] = useState('');

  const [activeTab, setActiveTab] = useState<AdminTab>(
    initialTab ?? (startInNewProject ? 'projects' : 'overview'),
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isOnline = useOnlineStatus();
  const [inquiries, setInquiries] = useState<InquiryItem[]>([]);
  const [analytics, setAnalytics] = useState<PublicAnalytics>(siteData.analytics);
  const [inquiryFilter, setInquiryFilter] = useState<'all' | 'pending' | 'completed'>('all');
  const [notice, setNotice] = useState<{ text: string; isError: boolean } | null>(null);
  const [liveAlert, setLiveAlert] = useState<{
    id: string;
    name: string;
    service: string;
    businessName?: string;
  } | null>(null);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return window.localStorage.getItem('ic_admin_sound') !== 'off';
  });
  const latestSeenInquiryIdRef = useRef<string | null>(null);
  const initializedRef = useRef(false);

  // Editable local forms
  const [heroDraft, setHeroDraft] = useState<HeroContent>(siteData.hero);
  const [contactDraft, setContactDraft] = useState<ContactInfo>(siteData.contact);
  const [newService, setNewService] = useState({
    title: '',
    summary: '',
    idealFor: '',
    features: '',
    icon: 'film' as ServiceItem['icon'],
  });
  const [newPlan, setNewPlan] = useState({
    name: '',
    price: '999',
    unitLabel: 'per month',
    description: '',
    features: '',
    ctaLabel: 'Choose Plan',
    featured: false,
  });
  const [newTestimonial, setNewTestimonial] = useState({
    name: '',
    role: 'Founder',
    business: '',
    quote: '',
    rating: 5,
    avatarUrl: '',
  });

  const notify = useCallback((text: string, isError = false) => {
    setNotice({ text, isError });
    window.setTimeout(() => {
      setNotice((curr) => (curr?.text === text ? null : curr));
    }, 3500);
  }, []);

  const loadDashboard = useCallback(
    async (activeToken: string) => {
      const res = await fetch('/api/admin/dashboard', {
        headers: { Authorization: `Bearer ${activeToken}` },
      });
      if (res.status === 401) {
        onTokenChange(null);
        return;
      }
      if (!res.ok) return;
      const json = (await res.json()) as {
        site: SiteData;
        inquiries: InquiryItem[];
        analytics: PublicAnalytics;
      };
      onSiteUpdated(json.site);
      setInquiries(json.inquiries);
      setAnalytics(json.analytics);
      setHeroDraft(json.site.hero);
      setContactDraft(json.site.contact);
      if (json.inquiries.length > 0 && !initializedRef.current) {
        latestSeenInquiryIdRef.current = json.inquiries[0].id;
      }
      initializedRef.current = true;
    },
    [onSiteUpdated, onTokenChange],
  );

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('ic_admin_sound', next ? 'on' : 'off');
      } catch {
        // Ignore storage error
      }
      return next;
    });
  }, []);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch('/api/admin/status', { cache: 'no-store' });
        if (res.ok) {
          setAuthStatus((await res.json()) as AdminStatus);
        }
      } catch {
        setAuthStatus({
          configured: true,
          source: 'claimed',
          hasSecurityQuestion: true,
          securityQuestion: 'What is your name?',
        });
      }
    })();
  }, []);

  useEffect(() => {
    if (token) {
      initializedRef.current = false;
      latestSeenInquiryIdRef.current = null;
      void loadDashboard(token);
    }
  }, [token, loadDashboard]);

  // Live customer request polling while authenticated
  useEffect(() => {
    if (!token) return;
    let active = true;

    const checkForNewRequests = async () => {
      try {
        const res = await fetch('/api/admin/notifications/summary', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.status === 401) {
          if (active) onTokenChange(null);
          return;
        }
        if (!res.ok || !active) return;
        const json = (await res.json()) as {
          pendingCount: number;
          latestId: string | null;
          latestInquiry: {
            id: string;
            name: string;
            businessName?: string;
            service: string;
            status: 'pending' | 'completed';
          } | null;
        };

        if (!initializedRef.current) {
          latestSeenInquiryIdRef.current = json.latestId;
          initializedRef.current = true;
          return;
        }

        const latest = json.latestInquiry;
        if (json.latestId && latest && json.latestId !== latestSeenInquiryIdRef.current) {
          latestSeenInquiryIdRef.current = json.latestId;
          await loadDashboard(token);
          if (!active) return;

          setLiveAlert({
            id: latest.id,
            name: latest.name,
            businessName: latest.businessName,
            service: latest.service,
          });
          if (soundEnabled) {
            playNotificationChime();
          }
          if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
            try {
              navigator.vibrate([250, 100, 250]);
            } catch {
              // Ignore unsupported vibrate errors
            }
          }

          if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
            const title = 'New Order — Instant Cuts';
            const body = `${latest.name}${
              latest.businessName ? ` (${latest.businessName})` : ''
            } ordered ${latest.service}`;
            if ('serviceWorker' in navigator) {
              navigator.serviceWorker.ready
                .then((reg) =>
                  reg.showNotification(title, {
                    body,
                    icon: '/pwa-192x192.png',
                    badge: '/pwa-192x192.png',
                    tag: latest.id,
                    requireInteraction: true,
                    data: { url: '/admin?tab=inquiries' },
                  }),
                )
                .catch(() => {
                  new Notification(title, { body, icon: '/pwa-192x192.png', tag: latest.id });
                });
            } else {
              new Notification(title, { body, icon: '/pwa-192x192.png', tag: latest.id });
            }
          }
        }
      } catch {
        // Ignore transient polling failures
      }
    };

    const intervalId = window.setInterval(() => void checkForNewRequests(), 15000);
    const onFocus = () => void checkForNewRequests();
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [loadDashboard, onTokenChange, soundEnabled, token]);

  // Reflect unread pending requests in browser tab title
  useEffect(() => {
    const baseTitle = 'Instant Cuts — Cinematic Reels & Business Websites';
    if (!token) {
      document.title = baseTitle;
      return;
    }
    const pending = inquiries.filter((i) => i.status === 'pending').length;
    document.title = pending > 0 ? `(${pending}) Instant Cuts Admin` : 'Instant Cuts Admin';
    return () => {
      document.title = baseTitle;
    };
  }, [inquiries, token]);

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSuccess('');
    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const json = (await res.json()) as { token?: string; error?: string; source?: 'env' | 'claimed' };
      if (!res.ok || !json.token) {
        setAuthError(json.error || 'Authentication failed.');
        return;
      }
      setPassword('');
      if (json.source) {
        setAuthStatus((prev) => ({
          ...prev,
          configured: true,
          source: json.source!,
        }));
      }
      onTokenChange(json.token);
    } catch {
      setAuthError('Network error. Please try again.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleForgotPasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSuccess('');
    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/admin/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          securityAnswer,
          newPassword: newResetPassword,
          confirmPassword: confirmResetPassword,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string; message?: string };
      if (!res.ok || !json.ok) {
        setAuthError(json.error || 'Could not reset password.');
        return;
      }
      setSecurityAnswer('');
      setNewResetPassword('');
      setConfirmResetPassword('');
      setPassword('');
      setForgotMode(false);
      setAuthStatus((prev) =>
        prev ? { ...prev, configured: true, source: 'claimed' } : prev,
      );
      setAuthSuccess(
        json.message || 'Password updated. Please sign in with your new password.',
      );
    } catch {
      setAuthError('Network error. Please try again.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    if (token) {
      try {
        await fetch('/api/admin/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch {
        // Proceed with local session clear
      }
    }
    onTokenChange(null);
    setInquiries([]);
    setLiveAlert(null);
    latestSeenInquiryIdRef.current = null;
    initializedRef.current = false;
  };

  const syncSite = (nextSite: SiteData) => {
    onSiteUpdated(nextSite);
    setAnalytics(nextSite.analytics);
    setHeroDraft(nextSite.hero);
    setContactDraft(nextSite.contact);
  };

  // --- Auth Gate Screen ---
  if (!token) {
    const canRecover = Boolean(authStatus.hasSecurityQuestion);
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center bg-[#090d22] px-6 py-16">
        <div aria-hidden="true" className="royal-glow pointer-events-none fixed inset-x-0 top-0 h-[420px]" />
        <div className="relative w-full max-w-md rounded-2xl border border-white/15 bg-[#0e132b]/90 p-8 shadow-2xl backdrop-blur-xl">
          <div className="mb-6 flex items-center justify-between">
            <img
              src={LOGO_URL}
              alt="Instant Cuts logo"
              className="h-12 w-12 rounded-full object-cover ring-1 ring-white/20"
              referrerPolicy="no-referrer"
            />
            <button
              type="button"
              onClick={onGoHome}
              className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-zinc-400 transition-colors hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Website
            </button>
          </div>

          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-300">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{forgotMode ? 'Password Recovery' : 'Portal Login Required'}</span>
          </div>
          <h1 className="font-display mt-2 text-2xl font-semibold tracking-tight text-white">
            {forgotMode ? 'Reset Admin Password' : 'Instant Cuts Admin Login'}
          </h1>
          <p className="mt-1.5 text-sm text-zinc-400">
            {forgotMode
              ? 'Answer your security question to choose a new admin password.'
              : 'Sign in with your password every time you open the website or browser shortcut.'}
          </p>

          {forgotMode ? (
            <form onSubmit={handleForgotPasswordSubmit} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="admin-security-answer"
                  className="mb-1.5 block text-xs font-medium text-amber-300"
                >
                  {authStatus?.securityQuestion || 'Security Question'}
                </label>
                <input
                  id="admin-security-answer"
                  type="text"
                  required
                  autoComplete="off"
                  value={securityAnswer}
                  onChange={(e) => setSecurityAnswer(e.target.value)}
                  placeholder="Enter your answer"
                  className="h-11 w-full rounded-lg border border-white/15 bg-[#070b1a] px-3.5 text-sm text-white placeholder-zinc-500 focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-reset-password"
                  className="mb-1.5 block text-xs font-medium text-zinc-300"
                >
                  New Password
                </label>
                <input
                  id="admin-reset-password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={newResetPassword}
                  onChange={(e) => setNewResetPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="h-11 w-full rounded-lg border border-white/15 bg-[#070b1a] px-3.5 text-sm text-white placeholder-zinc-500 focus:border-cyan-400 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-reset-password-confirm"
                  className="mb-1.5 block text-xs font-medium text-zinc-300"
                >
                  Confirm New Password
                </label>
                <input
                  id="admin-reset-password-confirm"
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={confirmResetPassword}
                  onChange={(e) => setConfirmResetPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="h-11 w-full rounded-lg border border-white/15 bg-[#070b1a] px-3.5 text-sm text-white placeholder-zinc-500 focus:border-cyan-400 focus:outline-none"
                />
              </div>

              {authError && (
                <p role="alert" className="text-sm font-medium text-rose-400">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                disabled={authSubmitting}
                className="btn-amber-interactive flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-xl px-5 py-2.5 text-sm font-semibold disabled:opacity-60"
              >
                {authSubmitting ? 'Verifying...' : 'Reset Password'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setForgotMode(false);
                  setAuthError('');
                  setSecurityAnswer('');
                  setNewResetPassword('');
                  setConfirmResetPassword('');
                }}
                className="w-full cursor-pointer py-1.5 text-center text-xs font-medium text-zinc-400 transition-colors hover:text-white"
              >
                Back to Sign In
              </button>
            </form>
          ) : (
            <form onSubmit={handleAuthSubmit} className="mt-6 space-y-4">
              {authSuccess && (
                <p
                  role="status"
                  className="rounded-lg border border-emerald-400/35 bg-emerald-950/40 px-3.5 py-2.5 text-xs font-medium text-emerald-200"
                >
                  {authSuccess}
                </p>
              )}

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label htmlFor="admin-password" className="text-xs font-medium text-zinc-300">
                    Password
                  </label>
                  {canRecover && (
                    <button
                      type="button"
                      onClick={() => {
                        setForgotMode(true);
                        setAuthError('');
                        setAuthSuccess('');
                      }}
                      className="cursor-pointer text-xs font-medium text-amber-300 transition-colors hover:text-amber-200 hover:underline"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <input
                  id="admin-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="h-11 w-full rounded-lg border border-white/15 bg-[#070b1a] px-3.5 text-sm text-white placeholder-zinc-500 focus:border-cyan-400 focus:outline-none"
                />
              </div>

              {authError && (
                <p role="alert" className="text-sm font-medium text-rose-400">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                disabled={authSubmitting}
                className="btn-brand-gradient flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-xl px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
              >
                {authSubmitting ? 'Verifying...' : 'Sign In to Admin Portal'}
              </button>
              <p className="text-center text-[11px] text-zinc-400">
                You will stay logged in on this device until you tap <strong className="text-zinc-200">Lock &amp; Logout</strong>.
              </p>
            </form>
          )}

          <div className="mt-6 border-t border-white/[0.08] pt-5">
            <p className="mb-2.5 text-center text-xs text-zinc-400">
              Install the private <strong className="text-zinc-200">IC Admin</strong> app on your phone for instant customer order alerts. The public website stays separate for customers.
            </p>
            <PWAInstallButton variant="button" label="Install Admin App on Phone" />
          </div>
        </div>
      </div>
    );
  }

  // --- Authenticated Handlers ---
  const saveHero = async (e: FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/hero', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(heroDraft),
    });
    const json = (await res.json()) as { site?: SiteData; error?: string };
    if (res.ok && json.site) {
      syncSite(json.site);
      notify('Homepage content updated live.');
    } else {
      notify(json.error || 'Could not update homepage.', true);
    }
  };

  const saveContact = async (e: FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/contact', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(contactDraft),
    });
    const json = (await res.json()) as { site?: SiteData; error?: string };
    if (res.ok && json.site) {
      syncSite(json.site);
      notify('Contact details updated live.');
    } else {
      notify(json.error || 'Could not update contact details.', true);
    }
  };

  const addService = async (e: FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/services', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        title: newService.title,
        summary: newService.summary,
        idealFor: newService.idealFor.split(',').map((s) => s.trim()).filter(Boolean),
        features: newService.features.split('\n').map((s) => s.trim()).filter(Boolean),
        icon: newService.icon,
      }),
    });
    const json = (await res.json()) as { site?: SiteData; error?: string };
    if (res.ok && json.site) {
      syncSite(json.site);
      setNewService({ title: '', summary: '', idealFor: '', features: '', icon: 'film' });
      notify('Service added.');
    } else {
      notify(json.error || 'Could not add service.', true);
    }
  };

  const deleteService = async (id: string) => {
    const res = await fetch(`/api/admin/services/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = (await res.json()) as { site?: SiteData };
    if (res.ok && json.site) {
      syncSite(json.site);
      notify('Service deleted.');
    }
  };

  const addPlan = async (e: FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/pricing', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        name: newPlan.name,
        price: Number(newPlan.price),
        currency: '₹',
        unitLabel: newPlan.unitLabel,
        description: newPlan.description,
        features: newPlan.features.split('\n').map((s) => s.trim()).filter(Boolean),
        ctaLabel: newPlan.ctaLabel,
        featured: newPlan.featured,
      }),
    });
    const json = (await res.json()) as { site?: SiteData; error?: string };
    if (res.ok && json.site) {
      syncSite(json.site);
      setNewPlan({
        name: '',
        price: '999',
        unitLabel: 'per month',
        description: '',
        features: '',
        ctaLabel: 'Choose Plan',
        featured: false,
      });
      notify('Pricing plan added.');
    } else {
      notify(json.error || 'Could not add plan.', true);
    }
  };

  const togglePlanFeatured = async (plan: PricingPlan) => {
    const res = await fetch(`/api/admin/pricing/${encodeURIComponent(plan.id)}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ featured: !plan.featured }),
    });
    const json = (await res.json()) as { site?: SiteData };
    if (res.ok && json.site) {
      syncSite(json.site);
      notify('Pricing plan updated.');
    }
  };

  const updatePlanPrice = async (plan: PricingPlan, nextPrice: string) => {
    const numeric = Number(nextPrice);
    if (!Number.isFinite(numeric) || numeric < 0) return;
    const res = await fetch(`/api/admin/pricing/${encodeURIComponent(plan.id)}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ price: numeric }),
    });
    const json = (await res.json()) as { site?: SiteData };
    if (res.ok && json.site) {
      syncSite(json.site);
      notify(`Updated ${plan.name} price.`);
    }
  };

  const deletePlan = async (id: string) => {
    const res = await fetch(`/api/admin/pricing/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = (await res.json()) as { site?: SiteData };
    if (res.ok && json.site) {
      syncSite(json.site);
      notify('Pricing plan removed.');
    }
  };

  const addTestimonial = async (e: FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/testimonials', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(newTestimonial),
    });
    const json = (await res.json()) as { site?: SiteData; error?: string };
    if (res.ok && json.site) {
      syncSite(json.site);
      setNewTestimonial({
        name: '',
        role: 'Founder',
        business: '',
        quote: '',
        rating: 5,
        avatarUrl: '',
      });
      notify('Testimonial added.');
    } else {
      notify(json.error || 'Could not add testimonial.', true);
    }
  };

  const deleteTestimonial = async (id: string) => {
    const res = await fetch(`/api/admin/testimonials/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = (await res.json()) as { site?: SiteData };
    if (res.ok && json.site) {
      syncSite(json.site);
      notify('Testimonial removed.');
    }
  };

  const updateInquiryStatus = async (id: string, status: 'pending' | 'completed') => {
    const res = await fetch(`/api/admin/inquiries/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status }),
    });
    const json = (await res.json()) as {
      inquiries?: InquiryItem[];
      analytics?: PublicAnalytics;
    };
    if (res.ok && json.inquiries && json.analytics) {
      setInquiries(json.inquiries);
      setAnalytics(json.analytics);
      notify(status === 'completed' ? 'Inquiry marked completed.' : 'Inquiry reopened.');
    }
  };

  const deleteInquiry = async (id: string) => {
    const res = await fetch(`/api/admin/inquiries/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = (await res.json()) as {
      inquiries?: InquiryItem[];
      analytics?: PublicAnalytics;
    };
    if (res.ok && json.inquiries && json.analytics) {
      setInquiries(json.inquiries);
      setAnalytics(json.analytics);
      notify('Inquiry deleted.');
    }
  };

  const pendingCount = inquiries.filter((i) => i.status === 'pending').length;

  const filteredInquiries = inquiries.filter((item) =>
    inquiryFilter === 'all' ? true : item.status === inquiryFilter,
  );

  return (
    <div className="min-h-screen bg-[#050507] text-white">
      {/* Admin Top Header */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#050507]/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-6">
          <div className="flex items-center gap-3">
            <span className="font-display text-lg font-semibold tracking-tight text-white">
              Instant Cuts
            </span>
            <span className="text-zinc-600" aria-hidden="true">·</span>
            <span className="text-xs font-medium text-blue-400">Admin Studio</span>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => {
                setActiveTab('inquiries');
                setLiveAlert(null);
              }}
              aria-label={`View customer requests (${pendingCount} pending)`}
              className="relative inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/15 bg-white/[0.04] text-zinc-200 transition-colors hover:border-emerald-400/50 hover:text-emerald-300"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              {pendingCount > 0 && (
                <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold leading-none text-white">
                  {pendingCount > 99 ? '99+' : pendingCount}
                </span>
              )}
            </button>
            <div className="hidden sm:block">
              <PWAInstallButton variant="compact" label="Install Admin App" />
            </div>
            <button
              type="button"
              onClick={onGoHome}
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/10"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">View Live Site</span>
              <span className="sm:hidden">Site</span>
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="hidden min-h-[36px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/10 px-3 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:border-red-500/40 hover:text-red-400 sm:inline-flex"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Lock &amp; Logout</span>
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 pb-28 sm:px-6 lg:flex-row lg:gap-8 lg:py-8 lg:pb-8">
        {/* Desktop Sidebar Tabs */}
        <aside className="hidden lg:block lg:w-56 lg:shrink-0">
          <nav className="flex flex-col gap-1.5" aria-label="Admin sections">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    if (tab.id === 'inquiries') setLiveAlert(null);
                  }}
                  className={`flex min-h-[40px] cursor-pointer items-center justify-between gap-2.5 whitespace-nowrap rounded-lg px-3.5 py-2 text-left text-sm font-medium transition-colors ${
                    active
                      ? 'bg-blue-600 text-white'
                      : 'text-zinc-400 hover:bg-white/[0.05] hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{tab.label}</span>
                  </span>
                  {tab.id === 'inquiries' && pendingCount > 0 && (
                    <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white tabular-nums">
                      {pendingCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Panel */}
        <main className="min-w-0 flex-1 space-y-6">
          <div className="sm:hidden">
            <PWAInstallButton variant="button" label="Install Admin App on Phone" />
          </div>
          {liveAlert && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-400/45 bg-gradient-to-r from-emerald-950/75 via-cyan-950/60 to-[#0c0c12] px-4 py-3.5 shadow-lg shadow-emerald-950/40"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-300">
                  <Bell className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-white">
                    New order from {liveAlert.name}
                    {liveAlert.businessName ? ` (${liveAlert.businessName})` : ''}
                  </p>
                  <p className="text-xs text-emerald-200/90">
                    Ordered: {liveAlert.service}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('inquiries');
                    setInquiryFilter('pending');
                    setLiveAlert(null);
                  }}
                  className="btn-emerald-interactive cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold"
                >
                  View Order
                </button>
                <button
                  type="button"
                  onClick={() => setLiveAlert(null)}
                  aria-label="Dismiss alert"
                  className="cursor-pointer rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {notice && (
            <div
              role="status"
              className={`rounded-lg border px-4 py-3 text-sm font-medium ${
                notice.isError
                  ? 'border-red-500/40 bg-red-950/40 text-red-200'
                  : 'border-blue-500/40 bg-blue-950/40 text-blue-100'
              }`}
            >
              {notice.text}
            </div>
          )}

          {/* Overview Tab */}
          {activeTab === 'overview' && (
            <div className="space-y-8">
              <div>
                <h1 className="font-display text-2xl font-semibold text-white">
                  Dashboard Overview
                </h1>
                <p className="mt-1 text-sm text-zinc-400">
                  Live metrics across your portfolio, services, and incoming client briefs.
                </p>
              </div>

              <AdminNotificationsPanel
                token={token}
                soundEnabled={soundEnabled}
                onToggleSound={toggleSound}
                onNotify={notify}
              />

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
                {[
                  { label: 'Total Projects', value: analytics.totalProjects },
                  { label: 'Reels Completed', value: analytics.totalReels },
                  { label: 'Websites Delivered', value: analytics.totalWebsites },
                  { label: 'Total Enquiries', value: analytics.totalEnquiries },
                  { label: 'Monthly Visitors', value: analytics.monthlyVisitors },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-2xl border border-white/[0.08] bg-[#0c0c12] p-5"
                  >
                    <p className="text-xs font-medium text-zinc-400">{stat.label}</p>
                    <p className="font-display tabular-nums mt-2 text-3xl font-semibold text-white">
                      {stat.value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl border border-white/[0.08] bg-[#0c0c12] p-6">
                <div className="flex items-center justify-between gap-4 border-b border-white/[0.06] pb-4">
                  <h2 className="font-display text-lg font-semibold text-white">
                    Recent Enquiries
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('inquiries')}
                    className="cursor-pointer text-xs font-semibold text-blue-400 hover:underline"
                  >
                    View All ({inquiries.length})
                  </button>
                </div>
                {inquiries.length === 0 ? (
                  <p className="py-8 text-center text-sm text-zinc-500">
                    No customer enquiries yet. Submissions from the contact form appear here immediately.
                  </p>
                ) : (
                  <ul className="divide-y divide-white/[0.06]">
                    {inquiries.slice(0, 5).map((inq) => (
                      <li key={inq.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-white">
                            {inq.name}
                            {inq.businessName ? ` · ${inq.businessName}` : ''}
                          </p>
                          <p className="text-xs text-zinc-400">
                            {inq.service} · {inq.email}
                          </p>
                        </div>
                        <span
                          className={`text-xs font-medium ${
                            inq.status === 'completed' ? 'text-blue-400' : 'text-zinc-300'
                          }`}
                        >
                          {inq.status === 'completed' ? 'Completed' : 'Pending'}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {/* Projects Tab */}
          {activeTab === 'projects' && (
            <ProjectsTab
              token={token}
              projects={siteData.projects}
              cloudInitialized={cloudInitialized}
              starterProjects={starterProjects}
              defaultFormOpen={startInNewProject}
              onSiteUpdated={syncSite}
              onNotify={notify}
            />
          )}

          {/* Services Tab */}
          {activeTab === 'services' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-2xl font-semibold text-white">Services</h2>
                <p className="mt-1 text-sm text-zinc-400">Manage the core offerings shown on the homepage.</p>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {siteData.services.map((srv) => (
                  <div
                    key={srv.id}
                    className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#0c0c12] p-5"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-display text-lg font-semibold text-white">{srv.title}</h3>
                        <button
                          type="button"
                          onClick={() => void deleteService(srv.id)}
                          aria-label={`Delete ${srv.title}`}
                          className="cursor-pointer rounded-lg p-1.5 text-zinc-500 hover:bg-red-600/15 hover:text-red-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-zinc-400">{srv.summary}</p>
                      <p className="mt-3 text-xs text-zinc-500">{srv.features.join(' · ')}</p>
                    </div>
                  </div>
                ))}
              </div>

              <form
                onSubmit={addService}
                className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#0c0c12] p-6"
              >
                <h3 className="font-display text-base font-semibold text-white">Add Service</h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <input
                    required
                    value={newService.title}
                    onChange={(e) => setNewService({ ...newService, title: e.target.value })}
                    placeholder="Service title"
                    className="h-10 rounded-lg border border-white/10 bg-[#08080c] px-3 text-sm text-white focus:border-blue-500 focus:outline-none"
                  />
                  <select
                    value={newService.icon}
                    onChange={(e) =>
                      setNewService({ ...newService, icon: e.target.value as ServiceItem['icon'] })
                    }
                    className="h-10 cursor-pointer rounded-lg border border-white/10 bg-[#08080c] px-3 text-sm text-white"
                  >
                    <option value="film">Film / Reels</option>
                    <option value="globe">Website</option>
                    <option value="megaphone">Advertising</option>
                    <option value="palette">Branding</option>
                    <option value="camera">Photography</option>
                  </select>
                </div>
                <textarea
                  required
                  rows={2}
                  value={newService.summary}
                  onChange={(e) => setNewService({ ...newService, summary: e.target.value })}
                  placeholder="Short description..."
                  className="w-full rounded-lg border border-white/10 bg-[#08080c] px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
                />
                <input
                  value={newService.idealFor}
                  onChange={(e) => setNewService({ ...newService, idealFor: e.target.value })}
                  placeholder="Ideal for (comma separated, e.g. Startups, Restaurants)"
                  className="h-10 w-full rounded-lg border border-white/10 bg-[#08080c] px-3 text-sm text-white focus:border-blue-500 focus:outline-none"
                />
                <textarea
                  rows={3}
                  value={newService.features}
                  onChange={(e) => setNewService({ ...newService, features: e.target.value })}
                  placeholder="Features (one per line)"
                  className="w-full rounded-lg border border-white/10 bg-[#08080c] px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"
                >
                  <Plus className="h-4 w-4" />
                  Add Service
                </button>
              </form>
            </div>
          )}

          {/* Pricing Tab */}
          {activeTab === 'pricing' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-2xl font-semibold text-white">Pricing Plans</h2>
                <p className="mt-1 text-sm text-zinc-400">Adjust prices, highlight a recommended plan, or add new packages.</p>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                {siteData.pricing.map((plan) => (
                  <div
                    key={plan.id}
                    className={`rounded-2xl border p-5 ${
                      plan.featured
                        ? 'border-blue-500/50 bg-blue-950/20'
                        : 'border-white/[0.08] bg-[#0c0c12]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display text-base font-semibold text-white">{plan.name}</h3>
                      <button
                        type="button"
                        onClick={() => void deletePlan(plan.id)}
                        aria-label={`Delete ${plan.name}`}
                        className="cursor-pointer text-zinc-500 hover:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="tabular-nums mt-2 text-2xl font-semibold text-white">
                      {formatPrice(plan.price, plan.currency)}
                      <span className="ml-1 text-xs font-normal text-zinc-400">/ {plan.unitLabel}</span>
                    </p>
                    <div className="mt-3 flex items-center gap-2">
                      <input
                        type="number"
                        defaultValue={plan.price}
                        onBlur={(e) => {
                          if (Number(e.target.value) !== plan.price) {
                            void updatePlanPrice(plan, e.target.value);
                          }
                        }}
                        aria-label={`Price for ${plan.name}`}
                        className="h-9 w-28 rounded-lg border border-white/10 bg-[#08080c] px-2.5 text-xs text-white"
                      />
                      <button
                        type="button"
                        onClick={() => void togglePlanFeatured(plan)}
                        className="cursor-pointer text-xs font-medium text-blue-400 hover:underline"
                      >
                        {plan.featured ? 'Unfeature' : 'Highlight'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <form
                onSubmit={addPlan}
                className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#0c0c12] p-6"
              >
                <h3 className="font-display text-base font-semibold text-white">Add Pricing Plan</h3>
                <div className="grid gap-4 sm:grid-cols-3">
                  <input
                    required
                    value={newPlan.name}
                    onChange={(e) => setNewPlan({ ...newPlan, name: e.target.value })}
                    placeholder="Plan name"
                    className="h-10 rounded-lg border border-white/10 bg-[#08080c] px-3 text-sm text-white"
                  />
                  <input
                    required
                    type="number"
                    min="0"
                    value={newPlan.price}
                    onChange={(e) => setNewPlan({ ...newPlan, price: e.target.value })}
                    placeholder="Price (₹)"
                    className="h-10 rounded-lg border border-white/10 bg-[#08080c] px-3 text-sm text-white"
                  />
                  <input
                    value={newPlan.unitLabel}
                    onChange={(e) => setNewPlan({ ...newPlan, unitLabel: e.target.value })}
                    placeholder="e.g. per month"
                    className="h-10 rounded-lg border border-white/10 bg-[#08080c] px-3 text-sm text-white"
                  />
                </div>
                <input
                  value={newPlan.description}
                  onChange={(e) => setNewPlan({ ...newPlan, description: e.target.value })}
                  placeholder="Short plan description"
                  className="h-10 w-full rounded-lg border border-white/10 bg-[#08080c] px-3 text-sm text-white"
                />
                <textarea
                  rows={3}
                  value={newPlan.features}
                  onChange={(e) => setNewPlan({ ...newPlan, features: e.target.value })}
                  placeholder="Included features (one per line)"
                  className="w-full rounded-lg border border-white/10 bg-[#08080c] px-3 py-2 text-sm text-white"
                />
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-zinc-300">
                  <input
                    type="checkbox"
                    checked={newPlan.featured}
                    onChange={(e) => setNewPlan({ ...newPlan, featured: e.target.checked })}
                    className="accent-blue-600"
                  />
                  Highlight as recommended plan
                </label>
                <div>
                  <button
                    type="submit"
                    className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"
                  >
                    <Plus className="h-4 w-4" />
                    Add Plan
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Testimonials Tab */}
          {activeTab === 'testimonials' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-2xl font-semibold text-white">Testimonials</h2>
                <p className="mt-1 text-sm text-zinc-400">Add or remove client reviews featured on the landing page.</p>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {siteData.testimonials.map((t: TestimonialItem) => (
                  <div
                    key={t.id}
                    className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#0c0c12] p-5"
                  >
                    <p className="text-sm leading-relaxed text-zinc-200">“{t.quote}”</p>
                    <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3">
                      <span className="text-xs text-zinc-400">
                        {t.name} · {t.role} {t.business ? `· ${t.business}` : ''}
                      </span>
                      <button
                        type="button"
                        onClick={() => void deleteTestimonial(t.id)}
                        className="cursor-pointer text-zinc-500 hover:text-red-400"
                        aria-label={`Delete testimonial from ${t.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <form
                onSubmit={addTestimonial}
                className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#0c0c12] p-6"
              >
                <h3 className="font-display text-base font-semibold text-white">Add Testimonial</h3>
                <div className="grid gap-4 sm:grid-cols-3">
                  <input
                    required
                    value={newTestimonial.name}
                    onChange={(e) => setNewTestimonial({ ...newTestimonial, name: e.target.value })}
                    placeholder="Client name"
                    className="h-10 rounded-lg border border-white/10 bg-[#08080c] px-3 text-sm text-white"
                  />
                  <input
                    value={newTestimonial.role}
                    onChange={(e) => setNewTestimonial({ ...newTestimonial, role: e.target.value })}
                    placeholder="Role (e.g. Founder)"
                    className="h-10 rounded-lg border border-white/10 bg-[#08080c] px-3 text-sm text-white"
                  />
                  <input
                    value={newTestimonial.business}
                    onChange={(e) =>
                      setNewTestimonial({ ...newTestimonial, business: e.target.value })
                    }
                    placeholder="Business name"
                    className="h-10 rounded-lg border border-white/10 bg-[#08080c] px-3 text-sm text-white"
                  />
                </div>
                <textarea
                  required
                  rows={3}
                  value={newTestimonial.quote}
                  onChange={(e) => setNewTestimonial({ ...newTestimonial, quote: e.target.value })}
                  placeholder="Client quote..."
                  className="w-full rounded-lg border border-white/10 bg-[#08080c] px-3 py-2 text-sm text-white"
                />
                <div className="flex flex-wrap items-center gap-4">
                  <MediaUploader
                    token={token}
                    accept="image"
                    label="Upload Photo (optional)"
                    onUploaded={(urls) =>
                      setNewTestimonial((prev) => ({ ...prev, avatarUrl: urls[0] || '' }))
                    }
                  />
                  <select
                    value={newTestimonial.rating}
                    onChange={(e) =>
                      setNewTestimonial({ ...newTestimonial, rating: Number(e.target.value) })
                    }
                    className="h-9 cursor-pointer rounded-lg border border-white/10 bg-[#08080c] px-3 text-xs text-white"
                  >
                    {[5, 4, 3].map((r) => (
                      <option key={r} value={r}>
                        {r} Stars
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"
                >
                  <Plus className="h-4 w-4" />
                  Add Testimonial
                </button>
              </form>
            </div>
          )}

          {/* Homepage Tab */}
          {activeTab === 'homepage' && (
            <form
              onSubmit={saveHero}
              className="space-y-5 rounded-2xl border border-white/[0.08] bg-[#0c0c12] p-6"
            >
              <div>
                <h2 className="font-display text-2xl font-semibold text-white">Homepage Content</h2>
                <p className="mt-1 text-sm text-zinc-400">Edit the hero copy, studio visual, and featured metrics.</p>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">Kicker</label>
                <input
                  value={heroDraft.kicker}
                  onChange={(e) => setHeroDraft({ ...heroDraft, kicker: e.target.value })}
                  className="h-10 w-full rounded-lg border border-white/10 bg-[#08080c] px-3 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">Headline</label>
                <input
                  value={heroDraft.headline}
                  onChange={(e) => setHeroDraft({ ...heroDraft, headline: e.target.value })}
                  className="h-10 w-full rounded-lg border border-white/10 bg-[#08080c] px-3 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">Subheading</label>
                <textarea
                  rows={2}
                  value={heroDraft.subheading}
                  onChange={(e) => setHeroDraft({ ...heroDraft, subheading: e.target.value })}
                  className="w-full rounded-lg border border-white/10 bg-[#08080c] px-3 py-2 text-sm text-white"
                />
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <MediaFrame
                  src={heroDraft.heroImage}
                  alt="Hero preview"
                  className="h-20 w-36 rounded-lg border border-white/10"
                />
                <MediaUploader
                  token={token}
                  accept="image"
                  label="Replace Hero Visual"
                  onUploaded={(urls) =>
                    setHeroDraft((prev) => ({ ...prev, heroImage: urls[0] || prev.heroImage }))
                  }
                />
              </div>
              <button
                type="submit"
                className="min-h-[42px] cursor-pointer rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-500"
              >
                Save Homepage
              </button>
            </form>
          )}

          {/* Inquiries Tab */}
          {activeTab === 'inquiries' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl font-semibold text-white">
                    Customer Orders
                  </h2>
                  <p className="mt-1 text-sm text-zinc-400">
                    Review incoming orders and track completed projects.
                  </p>
                </div>
                <div className="flex gap-1 rounded-lg border border-white/10 bg-[#0b0b10] p-1">
                  {(['all', 'pending', 'completed'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setInquiryFilter(status)}
                      className={`cursor-pointer rounded-md px-3 py-1 text-xs font-medium capitalize transition-colors ${
                        inquiryFilter === status
                          ? 'bg-blue-600 text-white'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>

              <AdminNotificationsPanel
                token={token}
                soundEnabled={soundEnabled}
                onToggleSound={toggleSound}
                onNotify={notify}
              />

              {filteredInquiries.length === 0 ? (
                <div className="rounded-2xl border border-white/[0.08] bg-[#0c0c12] px-6 py-12 text-center text-sm text-zinc-400">
                  No enquiries found in this view.
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredInquiries.map((inq) => (
                    <div
                      key={inq.id}
                      className="rounded-2xl border border-white/[0.08] bg-[#0c0c12] p-6"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                            <span
                              className={
                                inq.status === 'completed'
                                  ? 'font-semibold text-blue-400'
                                  : 'font-semibold text-white'
                              }
                            >
                              {inq.status === 'completed' ? 'Completed' : 'Pending'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{inq.service}</span>
                            {inq.budget && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="tabular-nums">{inq.budget}</span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              {formatDisplayDate(inq.createdAt.slice(0, 10))}
                            </span>
                          </div>
                          <h3 className="font-display mt-2 text-lg font-semibold text-white">
                            {inq.name}
                            {inq.businessName ? ` — ${inq.businessName}` : ''}
                          </h3>
                          <p className="mt-1 text-xs text-zinc-400">
                            {inq.phone} · {inq.email}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <a
                            href={buildWhatsAppHref(
                              inq.phone,
                              `Hi ${inq.name}, thanks for reaching out to Instant Cuts regarding ${inq.service}!`,
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[34px] items-center rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/10"
                          >
                            WhatsApp
                          </a>
                          <button
                            type="button"
                            onClick={() =>
                              void updateInquiryStatus(
                                inq.id,
                                inq.status === 'completed' ? 'pending' : 'completed',
                              )
                            }
                            className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600/20 px-3 py-1.5 text-xs font-semibold text-blue-300 hover:bg-blue-600/35"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {inq.status === 'completed' ? 'Reopen' : 'Mark Completed'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteInquiry(inq.id)}
                            aria-label={`Delete enquiry from ${inq.name}`}
                            className="inline-flex h-[34px] w-[34px] cursor-pointer items-center justify-center rounded-lg border border-white/10 text-zinc-400 hover:border-red-500/40 hover:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className="mt-4 border-t border-white/[0.06] pt-4 text-sm leading-relaxed text-zinc-300">
                        {inq.message}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Contact Settings Tab */}
          {activeTab === 'contact' && (
            <form
              onSubmit={saveContact}
              className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#0c0c12] p-6"
            >
              <div>
                <h2 className="font-display text-2xl font-semibold text-white">Contact Information</h2>
                <p className="mt-1 text-sm text-zinc-400">
                  Updates the contact section, floating action buttons, and footer across the site.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300">Phone</label>
                  <input
                    value={contactDraft.phone}
                    onChange={(e) => setContactDraft({ ...contactDraft, phone: e.target.value })}
                    className="h-10 w-full rounded-lg border border-white/10 bg-[#08080c] px-3 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                    WhatsApp Number (digits with country code)
                  </label>
                  <input
                    value={contactDraft.whatsapp}
                    onChange={(e) => setContactDraft({ ...contactDraft, whatsapp: e.target.value })}
                    className="h-10 w-full rounded-lg border border-white/10 bg-[#08080c] px-3 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300">Email</label>
                  <input
                    type="email"
                    value={contactDraft.email}
                    onChange={(e) => setContactDraft({ ...contactDraft, email: e.target.value })}
                    className="h-10 w-full rounded-lg border border-white/10 bg-[#08080c] px-3 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                    Instagram Handle
                  </label>
                  <input
                    value={contactDraft.instagramHandle}
                    onChange={(e) =>
                      setContactDraft({ ...contactDraft, instagramHandle: e.target.value })
                    }
                    className="h-10 w-full rounded-lg border border-white/10 bg-[#08080c] px-3 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                    Instagram URL
                  </label>
                  <input
                    type="url"
                    value={contactDraft.instagramUrl}
                    onChange={(e) =>
                      setContactDraft({ ...contactDraft, instagramUrl: e.target.value })
                    }
                    className="h-10 w-full rounded-lg border border-white/10 bg-[#08080c] px-3 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300">Hours</label>
                  <input
                    value={contactDraft.hours}
                    onChange={(e) => setContactDraft({ ...contactDraft, hours: e.target.value })}
                    className="h-10 w-full rounded-lg border border-white/10 bg-[#08080c] px-3 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300">Address</label>
                  <input
                    value={contactDraft.address}
                    onChange={(e) => setContactDraft({ ...contactDraft, address: e.target.value })}
                    className="h-10 w-full rounded-lg border border-white/10 bg-[#08080c] px-3 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300">City</label>
                  <input
                    value={contactDraft.city}
                    onChange={(e) => setContactDraft({ ...contactDraft, city: e.target.value })}
                    className="h-10 w-full rounded-lg border border-white/10 bg-[#08080c] px-3 text-sm text-white"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Google Maps Direct Link
                </label>
                <input
                  type="url"
                  value={contactDraft.mapUrl || ''}
                  onChange={(e) =>
                    setContactDraft({ ...contactDraft, mapUrl: e.target.value })
                  }
                  placeholder="https://maps.app.goo.gl/..."
                  className="h-10 w-full rounded-lg border border-white/10 bg-[#08080c] px-3 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Google Maps Embed URL (optional)
                </label>
                <input
                  type="url"
                  value={contactDraft.mapEmbedUrl}
                  onChange={(e) =>
                    setContactDraft({ ...contactDraft, mapEmbedUrl: e.target.value })
                  }
                  placeholder="https://www.google.com/maps/embed?..."
                  className="h-10 w-full rounded-lg border border-white/10 bg-[#08080c] px-3 text-sm text-white"
                />
              </div>
              <button
                type="submit"
                className="min-h-[42px] cursor-pointer rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-500"
              >
                Save Contact Details
              </button>
            </form>
          )}
        </main>
      </div>

      {/* Offline Status Pill */}
      {!isOnline && (
        <div
          role="status"
          className="fixed bottom-20 left-4 z-40 flex items-center gap-2 rounded-full border border-amber-400/40 bg-amber-950/90 px-3.5 py-1.5 text-xs font-medium text-amber-100 shadow-lg backdrop-blur-md lg:bottom-5"
        >
          <span className="h-2 w-2 rounded-full bg-amber-400" aria-hidden="true" />
          Offline — reconnect to receive live order alerts.
        </div>
      )}

      {/* Mobile App More Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 flex items-end bg-black/70 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="w-full rounded-t-3xl border-t border-white/15 bg-[#090d1f] p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <p className="font-display text-base font-semibold text-white">More Controls</p>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="cursor-pointer rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {MOBILE_MORE_TABS.map((id) => {
                const tab = TABS.find((t) => t.id === id);
                if (!tab) return null;
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(tab.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex min-h-[48px] cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 text-left text-sm font-medium transition-colors ${
                      active
                        ? 'border-blue-500/60 bg-blue-600/25 text-white'
                        : 'border-white/10 bg-white/[0.04] text-zinc-200 hover:bg-white/10'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0 text-cyan-300" aria-hidden="true" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                void handleLogout();
              }}
              className="mt-4 flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-rose-500/35 bg-rose-950/35 text-sm font-semibold text-rose-200"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Lock &amp; Logout</span>
            </button>
          </div>
        </div>
      )}

      {/* Mobile App Bottom Navigation Bar */}
      <nav
        aria-label="Mobile admin navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-white/12 bg-[#070b1d]/95 backdrop-blur-xl lg:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="grid grid-cols-5">
          {MOBILE_PRIMARY_TABS.map((id) => {
            const tab = TABS.find((t) => t.id === id);
            if (!tab) return null;
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setMobileMenuOpen(false);
                  if (tab.id === 'inquiries') setLiveAlert(null);
                }}
                className={`relative flex min-h-[60px] cursor-pointer flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium transition-colors ${
                  active ? 'text-cyan-300' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <span className="relative">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                  {tab.id === 'inquiries' && pendingCount > 0 && (
                    <span className="absolute -right-2 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold leading-none text-white tabular-nums">
                      {pendingCount > 99 ? '99+' : pendingCount}
                    </span>
                  )}
                </span>
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            className={`flex min-h-[60px] cursor-pointer flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium transition-colors ${
              mobileMenuOpen || MOBILE_MORE_TABS.includes(activeTab)
                ? 'text-cyan-300'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
            <span>More</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
