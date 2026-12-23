import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import type { PricingPlan, ProjectItem, SiteData } from './types';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { ServicesSection } from './components/ServicesSection';
import { PortfolioSection } from './components/PortfolioSection';
import { TeamSection } from './components/TeamSection';
import { WhyChooseSection } from './components/WhyChooseSection';
import { TestimonialsSection } from './components/TestimonialsSection';
import { ContactSection } from './components/ContactSection';
import { FloatingActions } from './components/FloatingActions';
import { Footer } from './components/Footer';
import { ProjectModal } from './components/ProjectModal';
import { ScrollProgress } from './components/ScrollProgress';
import { AmbientBackground } from './components/AmbientBackground';
import { subscribePublicProjects } from './lib/projectsCloud';
const AdminPortal = lazy(() =>
  import('./components/admin/AdminPortal').then((m) => ({ default: m.AdminPortal })),
);

function isAdminPath(pathname: string): boolean {
  return pathname === '/admin' || pathname.startsWith('/admin/');
}

function readAdminTabFromUrl(): 'overview' | 'projects' | 'inquiries' | undefined {
  if (typeof window === 'undefined') return undefined;
  const tab = new URLSearchParams(window.location.search).get('tab');
  if (tab === 'inquiries' || tab === 'projects' || tab === 'overview') {
    return tab;
  }
  return undefined;
}

const ADMIN_SESSION_STORAGE_KEY = 'ic_admin_session_token';

function readStoredAdminToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const saved = window.localStorage.getItem(ADMIN_SESSION_STORAGE_KEY);
    return saved && saved.trim().length > 0 ? saved.trim() : null;
  } catch {
    return null;
  }
}

export default function App() {
  const [pathname, setPathname] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/',
  );
  const [siteData, setSiteData] = useState<SiteData | null>(null);
  const [cloudProjects, setCloudProjects] = useState<ProjectItem[]>([]);
  const [cloudInitialized, setCloudInitialized] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [activeProject, setActiveProject] = useState<ProjectItem | null>(null);
  const [preselectedService, setPreselectedService] = useState<string | undefined>();
  // Persistent server-signed session token kept until manual Lock & Logout
  const [adminToken, setAdminToken] = useState<string | null>(() => readStoredAdminToken());
  const handleAdminTokenChange = useCallback((nextToken: string | null) => {
    setAdminToken(nextToken);
    if (typeof window === 'undefined') return;
    try {
      if (nextToken) {
        window.localStorage.setItem(ADMIN_SESSION_STORAGE_KEY, nextToken);
      } else {
        window.localStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota or restricted mode errors
    }
  }, []);
  const [startInNewProject, setStartInNewProject] = useState(false);
  const [initialAdminTab, setInitialAdminTab] = useState<'overview' | 'projects' | 'inquiries' | undefined>(() =>
    readAdminTabFromUrl(),
  );

  const navigateTo = useCallback((nextPath: string) => {
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setPathname(nextPath);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleOpenAdminFromLogo = useCallback(() => {
    setInitialAdminTab('projects');
    setStartInNewProject(true);
    navigateTo('/admin');
  }, [navigateTo]);

  const handleOpenAdminLogin = useCallback(() => {
    setStartInNewProject(false);
    setInitialAdminTab(undefined);
    navigateTo('/admin');
  }, [navigateTo]);

  useEffect(() => {
    const onPopState = () => {
      setPathname(window.location.pathname);
      setInitialAdminTab(readAdminTabFromUrl());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const adminRoute = isAdminPath(pathname);
    const manifestLink = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    if (manifestLink) {
      manifestLink.href = adminRoute ? '/admin-manifest.webmanifest' : '/manifest.webmanifest';
    }
    const appleTitle = document.querySelector<HTMLMetaElement>('meta[name="apple-mobile-web-app-title"]');
    if (appleTitle) {
      appleTitle.content = adminRoute ? 'IC Admin' : 'InstantCuts';
    }
    if (adminRoute) {
      document.title = 'Instant Cuts Admin';
    }
  }, [pathname]);

  const refreshSiteData = useCallback(async () => {
    try {
      const res = await fetch('/api/site', { cache: 'no-store' });
      if (!res.ok) throw new Error('Unable to load site data.');
      const data = (await res.json()) as SiteData;
      setSiteData(data);
      setLoadError('');
    } catch {
      setLoadError('Unable to reach the server. Please refresh shortly.');
    }
  }, []);

  useEffect(() => {
    void refreshSiteData();

    if (!isAdminPath(window.location.pathname)) {
      void fetch('/api/visits', { method: 'POST' }).catch(() => {});
    }
  }, [refreshSiteData]);

  // Live public subscription to permanent Firestore projects (visible to everyone with the link)
  useEffect(() => {
    const unsubscribe = subscribePublicProjects((items, initialized) => {
      setCloudProjects(items);
      setCloudInitialized(initialized);
    });
    return unsubscribe;
  }, []);

  const handleNavigateSection = useCallback((id: string) => {
    if (id === 'top') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const handleSelectService = useCallback(
    (serviceTitle: string) => {
      setPreselectedService(serviceTitle);
      handleNavigateSection('contact');
    },
    [handleNavigateSection],
  );

  const handleChoosePlan = useCallback(
    (plan: PricingPlan) => {
      setPreselectedService(`${plan.name} (₹${plan.price.toLocaleString('en-IN')})`);
      handleNavigateSection('contact');
    },
    [handleNavigateSection],
  );

  // Loading state with sleek cinema hairline progress bar
  if (!siteData) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#050507] px-6 text-center">
        <p className="font-display text-2xl font-semibold tracking-tight text-white">
          Instant Cuts
        </p>
        {loadError ? (
          <p className="mt-3 text-sm text-red-400">{loadError}</p>
        ) : (
          <div className="mt-5 h-[2px] w-40 overflow-hidden rounded-full bg-white/10">
            <div className="animate-loader-line h-full w-full bg-blue-500" />
          </div>
        )}
      </div>
    );
  }

  // Use permanent Firestore projects as the single source of truth once initialized
  const useCloudProjects = cloudInitialized || cloudProjects.length > 0;
  const effectiveSiteData: SiteData = useCloudProjects
    ? {
        ...siteData,
        projects: cloudProjects,
        analytics: {
          ...siteData.analytics,
          totalProjects: cloudProjects.length,
          totalReels: cloudProjects.filter(
            (p) =>
              p.category === 'Reels' ||
              p.category === 'Restaurant' ||
              p.category === 'Product' ||
              p.category === 'Advertisement',
          ).length,
          totalWebsites: cloudProjects.filter((p) => p.category === 'Websites').length,
        },
      }
    : siteData;

  // Hidden /admin CMS route
  if (isAdminPath(pathname)) {
    return (
      <Suspense
        fallback={
          <div className="flex min-h-screen flex-col items-center justify-center bg-[#050507] px-6 text-center">
            <p className="font-display text-xl font-semibold tracking-tight text-white">
              Instant Cuts Admin
            </p>
            <div className="mt-4 h-[2px] w-36 overflow-hidden rounded-full bg-white/10">
              <div className="animate-loader-line h-full w-full bg-cyan-400" />
            </div>
          </div>
        }
      >
        <AdminPortal
          token={adminToken}
          onTokenChange={handleAdminTokenChange}
          siteData={effectiveSiteData}
          onSiteUpdated={setSiteData}
          cloudInitialized={useCloudProjects}
          starterProjects={siteData.projects}
          startInNewProject={startInNewProject}
          initialTab={initialAdminTab}
          onGoHome={() => {
            setStartInNewProject(false);
            setInitialAdminTab(undefined);
            navigateTo('/');
            void refreshSiteData();
          }}
        />
      </Suspense>
    );
  }

  // Public Agency Website
  return (
    <div className="relative min-h-screen overflow-x-clip bg-[#090d22] text-white">
      <AmbientBackground />
      <div className="relative z-10">
        <ScrollProgress />
        <Navbar
          onNavigateSection={handleNavigateSection}
          onOpenAdmin={handleOpenAdminFromLogo}
        />

        <main>
        <HeroSection
          hero={siteData.hero}
          pricing={siteData.pricing}
          onNavigateSection={handleNavigateSection}
          onChoosePlan={handleChoosePlan}
        />
        <TeamSection
          contact={siteData.contact}
          onBookShoot={() => handleSelectService('Professional Reel (₹499)')}
          onBookWebsite={() => handleSelectService('Business Website (₹2,499)')}
        />
        <PortfolioSection
          projects={effectiveSiteData.projects}
          onOpenProject={setActiveProject}
        />
        <ServicesSection
          services={siteData.services}
          onSelectService={handleSelectService}
        />
        <WhyChooseSection items={siteData.whyChoose} />
        <TestimonialsSection testimonials={siteData.testimonials} />
        <ContactSection
          contact={siteData.contact}
          preselectedService={preselectedService}
          serviceOptions={siteData.services.map((s) => s.title)}
        />
      </main>

      <Footer
        contact={siteData.contact}
        onNavigateSection={handleNavigateSection}
        onOpenAdmin={handleOpenAdminLogin}
      />
      <FloatingActions contact={siteData.contact} />

        <ProjectModal
          project={activeProject}
          onClose={() => setActiveProject(null)}
        />
      </div>
    </div>
  );
}
