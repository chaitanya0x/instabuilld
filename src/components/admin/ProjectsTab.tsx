import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  browserPopupRedirectResolver,
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import {
  CheckCircle2,
  Cloud,
  ExternalLink,
  Film,
  Globe,
  ImagePlus,
  Link2,
  Pencil,
  ShieldAlert,
  Star,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import type { ProjectCategory, ProjectItem, SiteData } from '../../types';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  auth,
  googleProvider,
  isOwnerAdminUser,
} from '../../lib/firebase';
import {
  createCloudProject,
  deleteCloudProject,
  importProjectsToCloud,
  updateCloudProject,
} from '../../lib/projectsCloud';
import { safeHref } from '../../lib/safeUrl';
import { MediaFrame } from '../MediaFrame';
import { MediaUploader } from './MediaUploader';

interface ProjectsTabProps {
  token: string;
  projects: ProjectItem[];
  cloudInitialized?: boolean;
  starterProjects?: ProjectItem[];
  defaultFormOpen?: boolean;
  onSiteUpdated: (site: SiteData) => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

const REEL_CATEGORIES: ProjectCategory[] = [
  'Reels',
  'Restaurant',
  'Product',
  'Branding',
  'Advertisement',
];

const ALL_CATEGORIES: ProjectCategory[] = [
  'Reels',
  'Restaurant',
  'Product',
  'Branding',
  'Advertisement',
  'Websites',
];

interface BoxDraft {
  name: string;
  description: string;
  clientName: string;
  category: ProjectCategory;
  date: string;
  thumbnailUrl: string;
  videoUrl: string;
  linkUrl: string;
  featured: boolean;
}

const todayIso = () => new Date().toISOString().slice(0, 10);

const emptyReelDraft = (): BoxDraft => ({
  name: '',
  description: '',
  clientName: '',
  category: 'Reels',
  date: todayIso(),
  thumbnailUrl: '',
  videoUrl: '',
  linkUrl: '',
  featured: false,
});

const emptyWebsiteDraft = (): BoxDraft => ({
  name: '',
  description: '',
  clientName: '',
  category: 'Websites',
  date: todayIso(),
  thumbnailUrl: '',
  videoUrl: '',
  linkUrl: '',
  featured: false,
});

export function ProjectsTab({
  token,
  projects,
  cloudInitialized = false,
  starterProjects = [],
  onSiteUpdated,
  onNotify,
}: ProjectsTabProps) {
  const [cloudUser, setCloudUser] = useState<User | null>(() => auth.currentUser);
  const [cloudConnecting, setCloudConnecting] = useState(false);
  const [cloudError, setCloudError] = useState<{
    message: string;
    code?: string;
    showRedirectFallback?: boolean;
  } | null>(null);
  const [importingStarters, setImportingStarters] = useState(false);

  const [reelDraft, setReelDraft] = useState<BoxDraft>(emptyReelDraft);
  const [reelSaving, setReelSaving] = useState(false);

  const [siteDraft, setSiteDraft] = useState<BoxDraft>(emptyWebsiteDraft);
  const [siteSaving, setSiteSaving] = useState(false);

  const [editing, setEditing] = useState<{
    id: string;
    focusThumbnail: boolean;
    draft: BoxDraft;
  } | null>(null);
  const [editSaving, setEditSaving] = useState(false);
  const [modalConfirmDelete, setModalConfirmDelete] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const editThumbSectionRef = useRef<HTMLDivElement | null>(null);
  const cloudCardRef = useRef<HTMLDivElement | null>(null);

  const isCloudOwner = isOwnerAdminUser(cloudUser);
  const isInIframe = (() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.top !== window.self;
    } catch {
      return true;
    }
  })();

  const formatAuthError = (
    err: unknown,
  ): { message: string; code?: string; showRedirectFallback: boolean } => {
    const code =
      err && typeof err === 'object' && 'code' in err && typeof err.code === 'string'
        ? err.code
        : undefined;
    const hostname = typeof window !== 'undefined' ? window.location.hostname : 'this domain';

    switch (code) {
      case 'auth/popup-blocked':
        return {
          code,
          showRedirectFallback: true,
          message:
            'Your browser blocked the Google sign-in popup. Allow popups for this site and tap Connect Google again, or use Sign In Without Popup below.',
        };
      case 'auth/popup-closed-by-user':
        return {
          code,
          showRedirectFallback: true,
          message:
            'The Google sign-in window closed before finishing. Tap Connect Google to try again, or try Sign In Without Popup below.',
        };
      case 'auth/cancelled-popup-request':
        return {
          code,
          showRedirectFallback: true,
          message:
            'A sign-in window was already interrupted. Tap Connect Google once to try again.',
        };
      case 'auth/unauthorized-domain':
        return {
          code,
          showRedirectFallback: false,
          message: `Google sign-in is not yet allowed on "${hostname}". Open your authorized preview link or add "${hostname}" under Firebase Console → Authentication → Settings → Authorized domains.`,
        };
      case 'auth/operation-not-allowed':
        return {
          code,
          showRedirectFallback: false,
          message:
            'Google Sign-In is disabled in Firebase Console. Enable Google under Authentication → Sign-in method.',
        };
      case 'auth/network-request-failed':
        return {
          code,
          showRedirectFallback: false,
          message: 'Network error while contacting Google. Check your connection and try again.',
        };
      case 'auth/web-storage-unsupported':
        return {
          code,
          showRedirectFallback: false,
          message:
            'Your browser is blocking storage needed for Google sign-in. Turn off strict/private blocking or open in Chrome or Safari.',
        };
      case 'auth/internal-error':
        return {
          code,
          showRedirectFallback: true,
          message:
            'Google sign-in could not complete in this window. Try opening the Admin portal in a new tab or use Sign In Without Popup below.',
        };
      default: {
        const raw = err instanceof Error ? err.message : 'Google sign-in could not complete.';
        return {
          code,
          showRedirectFallback: true,
          message: code
            ? `Could not connect Google account (${code}). Please try again or open in a new tab.`
            : raw,
        };
      }
    }
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setCloudUser(u);
      if (isOwnerAdminUser(u)) {
        setCloudError(null);
      }
    });

    // Only complete redirect-based sign-in when the user explicitly initiated the fallback
    let pendingRedirect = false;
    try {
      pendingRedirect = window.sessionStorage.getItem('ic_pending_google_redirect') === '1';
      if (pendingRedirect) {
        window.sessionStorage.removeItem('ic_pending_google_redirect');
      }
    } catch {
      pendingRedirect = false;
    }

    if (pendingRedirect) {
      void getRedirectResult(auth, browserPopupRedirectResolver)
        .then((cred) => {
          if (!cred?.user) return;
          if (isOwnerAdminUser(cred.user)) {
            setCloudError(null);
            onNotify('Cloud storage connected. Every project you publish now stays live forever.');
          } else {
            setCloudError({
              message: `You signed in as ${cred.user.email || 'another account'}. Please switch to ${BOOTSTRAPPED_ADMIN_EMAIL} to publish permanently.`,
              showRedirectFallback: false,
            });
          }
        })
        .catch((err) => {
          const formatted = formatAuthError(err);
          setCloudError(formatted);
          onNotify(formatted.message, true);
        });
    }

    return unsub;
  }, [onNotify]);

  const connectCloudOwner = async () => {
    setCloudError(null);
    setCloudConnecting(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider, browserPopupRedirectResolver);
      if (!isOwnerAdminUser(cred.user)) {
        const msg = `Please sign in with your owner Google account (${BOOTSTRAPPED_ADMIN_EMAIL}) to publish projects permanently.`;
        setCloudError({ message: msg, showRedirectFallback: false });
        onNotify(msg, true);
        return;
      }
      setCloudError(null);
      onNotify('Cloud storage connected. Every project you publish now stays live forever.');
    } catch (err) {
      const formatted = formatAuthError(err);
      setCloudError(formatted);
      onNotify(formatted.message, true);
    } finally {
      setCloudConnecting(false);
    }
  };

  const connectCloudViaRedirect = async () => {
    setCloudError(null);
    setCloudConnecting(true);
    try {
      try {
        window.sessionStorage.setItem('ic_pending_google_redirect', '1');
      } catch {
        // Ignore restricted storage
      }
      await signInWithRedirect(auth, googleProvider, browserPopupRedirectResolver);
    } catch (err) {
      try {
        window.sessionStorage.removeItem('ic_pending_google_redirect');
      } catch {
        // Ignore restricted storage
      }
      const formatted = formatAuthError(err);
      setCloudError(formatted);
      onNotify(formatted.message, true);
      setCloudConnecting(false);
    }
  };

  const ensureCloudOwner = async (): Promise<User | null> => {
    if (isOwnerAdminUser(auth.currentUser)) {
      return auth.currentUser;
    }
    cloudCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    onNotify(
      `Click "Connect Google" above (${BOOTSTRAPPED_ADMIN_EMAIL}) once to save projects permanently for everyone with the link.`,
      true,
    );
    return null;
  };

  const handleImportStarters = async () => {
    const user = await ensureCloudOwner();
    if (!user) return;
    setImportingStarters(true);
    try {
      const count = await importProjectsToCloud(starterProjects, user.uid);
      onNotify(`Saved ${count} existing project${count === 1 ? '' : 's'} permanently to the cloud.`);
    } catch {
      onNotify('Could not save existing projects to cloud storage.', true);
    } finally {
      setImportingStarters(false);
    }
  };

  useEffect(() => {
    if (!editing) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setEditing(null);
        setModalConfirmDelete(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    if (editing.focusThumbnail) {
      window.setTimeout(
        () => editThumbSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
        60,
      );
    }
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editing]);

  const publishProject = async (
    kind: 'reel' | 'website',
    draft: BoxDraft,
    setSaving: (v: boolean) => void,
    reset: () => void,
  ) => {
    if (!draft.name.trim()) {
      onNotify(`Please enter a ${kind === 'reel' ? 'reel' : 'website'} project name.`, true);
      return;
    }
    if (!draft.description.trim()) {
      onNotify('Please add a short description.', true);
      return;
    }
    setSaving(true);
    try {
      const owner = await ensureCloudOwner();
      if (!owner) {
        return;
      }
      const thumb = draft.thumbnailUrl.trim();
      await createCloudProject(
        {
          name: draft.name.trim(),
          description: draft.description.trim(),
          clientName: draft.clientName.trim(),
          category: kind === 'website' ? 'Websites' : draft.category,
          date: draft.date,
          thumbnailUrl: thumb,
          videoUrl: kind === 'reel' ? draft.videoUrl.trim() : '',
          reelUrl: kind === 'reel' ? draft.linkUrl.trim() : '',
          websiteUrl: kind === 'website' ? draft.linkUrl.trim() : '',
          featured: draft.featured,
        },
        owner.uid,
      );
      // Best-effort sync to server cache without blocking permanent cloud publish
      void fetch('/api/admin/projects', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: draft.name.trim(),
          description: draft.description.trim(),
          clientName: draft.clientName.trim(),
          category: kind === 'website' ? 'Websites' : draft.category,
          thumbnailUrl: thumb,
          mediaUrls: [],
          videoUrl: kind === 'reel' ? draft.videoUrl.trim() : '',
          reelUrl: kind === 'reel' ? draft.linkUrl.trim() : '',
          websiteUrl: kind === 'website' ? draft.linkUrl.trim() : '',
          featured: draft.featured,
        }),
      })
        .then((r) => r.json())
        .then((j: { site?: SiteData }) => {
          if (j.site) onSiteUpdated(j.site);
        })
        .catch(() => {});
      reset();
      onNotify(
        kind === 'reel'
          ? 'Reel saved permanently and live on the home page for everyone.'
          : 'Website saved permanently and live on the home page for everyone.',
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not publish project to cloud storage.', true);
    } finally {
      setSaving(false);
    }
  };

  const handleReelSubmit = (e: FormEvent) => {
    e.preventDefault();
    void publishProject('reel', reelDraft, setReelSaving, () => setReelDraft(emptyReelDraft()));
  };

  const handleSiteSubmit = (e: FormEvent) => {
    e.preventDefault();
    void publishProject('website', siteDraft, setSiteSaving, () =>
      setSiteDraft(emptyWebsiteDraft()),
    );
  };

  const openEdit = (p: ProjectItem, focusThumbnail = false) => {
    const isWebsite = p.category === 'Websites';
    setModalConfirmDelete(false);
    setEditing({
      id: p.id,
      focusThumbnail,
      draft: {
        name: p.name,
        description: p.description,
        clientName: p.clientName || '',
        category: p.category,
        date: p.date || todayIso(),
        thumbnailUrl: p.thumbnailUrl || p.mediaUrls?.[0] || '',
        videoUrl: p.videoUrl || '',
        linkUrl: isWebsite ? p.websiteUrl || '' : p.reelUrl || '',
        featured: p.featured,
      },
    });
  };

  const handleEditSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (!editing.draft.name.trim() || !editing.draft.description.trim()) {
      onNotify('Project name and description are required.', true);
      return;
    }
    setEditSaving(true);
    try {
      const owner = await ensureCloudOwner();
      if (!owner) {
        return;
      }
      const thumb = editing.draft.thumbnailUrl.trim();
      const isWebsite = editing.draft.category === 'Websites';
      await updateCloudProject(editing.id, {
        name: editing.draft.name.trim(),
        description: editing.draft.description.trim(),
        clientName: editing.draft.clientName.trim(),
        category: editing.draft.category,
        date: editing.draft.date,
        thumbnailUrl: thumb,
        videoUrl: isWebsite ? '' : editing.draft.videoUrl.trim(),
        reelUrl: isWebsite ? '' : editing.draft.linkUrl.trim(),
        websiteUrl: isWebsite ? editing.draft.linkUrl.trim() : '',
        featured: editing.draft.featured,
      });
      setEditing(null);
      setModalConfirmDelete(false);
      onNotify('Project updated permanently on the live home page.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not update project.', true);
    } finally {
      setEditSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const owner = await ensureCloudOwner();
      if (!owner) {
        return;
      }
      await deleteCloudProject(id, owner.uid);
      setConfirmDeleteId(null);
      setModalConfirmDelete(false);
      setEditing((curr) => (curr?.id === id ? null : curr));
      onNotify('Project permanently deleted from the website.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not delete project.', true);
    }
  };

  const toggleFeatured = async (p: ProjectItem) => {
    try {
      const owner = await ensureCloudOwner();
      if (!owner) {
        return;
      }
      await updateCloudProject(p.id, { featured: !p.featured });
      onNotify(!p.featured ? 'Pinned as Featured.' : 'Removed from Featured.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not update project.', true);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-2xl font-semibold text-white">
          Upload Projects
        </h2>
        <p className="mt-1 text-sm text-zinc-400">
          Projects are saved permanently in cloud storage so everyone who opens your website link always sees them on the home page.
        </p>
      </div>

      {/* Permanent Cloud Storage Connection Card */}
      <div
        ref={cloudCardRef}
        className={`rounded-2xl border p-5 ${
          isCloudOwner
            ? 'border-emerald-400/35 bg-emerald-950/20'
            : 'border-amber-400/40 bg-amber-950/20'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            {isCloudOwner ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" aria-hidden="true" />
            ) : (
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" aria-hidden="true" />
            )}
            <div>
              <p className="text-sm font-semibold text-white">
                {isCloudOwner
                  ? 'Permanent Cloud Storage Active'
                  : cloudUser
                    ? 'Wrong Google Account Connected'
                    : 'Connect Google to Save Projects Forever'}
              </p>
              <p className="mt-0.5 text-xs text-zinc-300">
                {isCloudOwner
                  ? `Signed in as ${cloudUser?.email}. Every upload, edit, and preview image stays permanently live on the home page for everyone with the link.`
                  : cloudUser
                    ? `You signed in as ${cloudUser.email || 'another account'}${
                        !cloudUser.emailVerified ? ' (unverified email)' : ''
                      }. Please switch to ${BOOTSTRAPPED_ADMIN_EMAIL} to publish permanently.`
                    : `Verify once with your owner Google account (${BOOTSTRAPPED_ADMIN_EMAIL}) to lock permanent cloud publishing. Visitors see your projects automatically with no login needed.`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isCloudOwner && !cloudInitialized && starterProjects.length > 0 && (
              <button
                type="button"
                disabled={importingStarters}
                onClick={() => void handleImportStarters()}
                className="btn-cyan-interactive inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-60"
              >
                <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                {importingStarters ? 'Saving...' : `Save ${starterProjects.length} Existing Projects`}
              </button>
            )}
            {!isCloudOwner ? (
              <button
                type="button"
                disabled={cloudConnecting}
                onClick={() => void connectCloudOwner()}
                className="btn-amber-interactive inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-60"
              >
                <Cloud className="h-4 w-4" aria-hidden="true" />
                {cloudConnecting
                  ? 'Connecting...'
                  : cloudUser
                    ? 'Switch Google Account'
                    : 'Connect Google'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void signOut(auth)}
                className="cursor-pointer rounded-xl border border-white/15 px-3 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:bg-white/10 hover:text-white"
              >
                Disconnect Cloud
              </button>
            )}
          </div>
        </div>

        {!isCloudOwner && cloudError && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-red-400/35 bg-red-950/35 p-3.5 text-xs text-red-100"
          >
            <p className="font-medium leading-relaxed">{cloudError.message}</p>
            {cloudError.code && (
              <p className="mt-1 text-[11px] text-red-200/80">Code: {cloudError.code}</p>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-2.5">
              {cloudError.showRedirectFallback && !isInIframe && (
                <button
                  type="button"
                  disabled={cloudConnecting}
                  onClick={() => void connectCloudViaRedirect()}
                  className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg border border-amber-300/40 bg-amber-500/20 px-3 py-1.5 text-xs font-semibold text-amber-100 transition-colors hover:bg-amber-500/30 disabled:opacity-60"
                >
                  Sign In Without Popup
                </button>
              )}
              {isInIframe && (
                <a
                  href={typeof window !== 'undefined' ? window.location.href : '/admin?tab=projects'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-amber-300/40 bg-amber-500/20 px-3 py-1.5 text-xs font-semibold text-amber-100 transition-colors hover:bg-amber-500/30"
                >
                  Open Admin in New Tab
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Two Separate Upload Boxes */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* BOX 1: REELS UPLOAD */}
        <form
          onSubmit={handleReelSubmit}
          className="flex flex-col justify-between space-y-5 rounded-2xl border border-purple-500/35 bg-gradient-to-b from-purple-950/20 via-[#0d0d17] to-[#0a0a12] p-6"
        >
          <div className="space-y-4">
            <div className="flex items-center gap-3 border-b border-white/[0.08] pb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-purple-400/35 bg-purple-600/20">
                <Film className="h-5 w-5 text-purple-300" aria-hidden="true" />
              </div>
              <div>
                <h3 className="font-display text-lg font-semibold text-white">
                  Reels Upload
                </h3>
                <p className="text-xs text-zinc-400">
                  Upload a preview image and your Instagram Reel link.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Reel Title *
                </label>
                <input
                  type="text"
                  required
                  value={reelDraft.name}
                  onChange={(e) => setReelDraft({ ...reelDraft, name: e.target.value })}
                  placeholder="e.g. Cafe Launch Reel"
                  className="h-10 w-full rounded-lg border border-white/10 bg-[#07070c] px-3 text-sm text-white placeholder-zinc-600 focus:border-purple-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Category
                </label>
                <select
                  value={reelDraft.category}
                  onChange={(e) =>
                    setReelDraft({ ...reelDraft, category: e.target.value as ProjectCategory })
                  }
                  className="h-10 w-full cursor-pointer rounded-lg border border-white/10 bg-[#07070c] px-3 text-sm text-white focus:border-purple-400 focus:outline-none"
                >
                  {REEL_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Short Description *
              </label>
              <textarea
                rows={2}
                required
                value={reelDraft.description}
                onChange={(e) => setReelDraft({ ...reelDraft, description: e.target.value })}
                placeholder="Describe the shoot, pacing, or editing style..."
                className="w-full rounded-lg border border-white/10 bg-[#07070c] px-3 py-2 text-sm text-white placeholder-zinc-600 focus:border-purple-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Reel / Instagram Link
              </label>
              <div className="relative">
                <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  type="url"
                  value={reelDraft.linkUrl}
                  onChange={(e) => setReelDraft({ ...reelDraft, linkUrl: e.target.value })}
                  placeholder="https://instagram.com/reel/..."
                  className="h-10 w-full rounded-lg border border-white/10 bg-[#07070c] pl-9 pr-3 text-sm text-white placeholder-zinc-600 focus:border-purple-400 focus:outline-none"
                />
              </div>
            </div>

            {/* Reel Preview Image + Optional Video */}
            <div className="space-y-3 rounded-xl border border-white/[0.08] bg-[#08080f] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-white">Preview Image</p>
                  <p className="text-[11px] text-zinc-500">Shown directly on the website home page.</p>
                </div>
                <MediaUploader
                  token={token}
                  accept="image"
                  label={reelDraft.thumbnailUrl ? 'Replace Preview Image' : 'Upload Preview Image'}
                  onUploaded={(urls) =>
                    setReelDraft((prev) => ({ ...prev, thumbnailUrl: urls[0] || '' }))
                  }
                />
              </div>
              {reelDraft.thumbnailUrl ? (
                <div className="flex items-center gap-3">
                  <MediaFrame
                    src={reelDraft.thumbnailUrl}
                    alt="Reel preview image"
                    className="h-20 w-28 rounded-lg border border-white/15"
                  />
                  <button
                    type="button"
                    onClick={() => setReelDraft({ ...reelDraft, thumbnailUrl: '' })}
                    className="cursor-pointer text-xs text-zinc-400 hover:text-red-400"
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <p className="text-[11px] text-zinc-500">
                  Upload any image to display as this reel’s preview on your website.
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-3">
                <span className="text-xs text-zinc-400">Video file (optional)</span>
                <MediaUploader
                  token={token}
                  accept="video"
                  label="Upload Video"
                  onUploaded={(urls) =>
                    setReelDraft((prev) => ({ ...prev, videoUrl: urls[0] || '' }))
                  }
                />
              </div>
              {reelDraft.videoUrl && (
                <div className="flex items-center gap-2 text-xs text-purple-300">
                  <Video className="h-3.5 w-3.5" />
                  <a
                    href={safeHref(reelDraft.videoUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline hover:text-white"
                  >
                    Video attached
                  </a>
                  <button
                    type="button"
                    onClick={() => setReelDraft({ ...reelDraft, videoUrl: '' })}
                    className="ml-auto cursor-pointer text-zinc-400 hover:text-red-400"
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <input
                type="text"
                value={reelDraft.clientName}
                onChange={(e) => setReelDraft({ ...reelDraft, clientName: e.target.value })}
                placeholder="Client name (optional)"
                className="h-9 flex-1 rounded-lg border border-white/10 bg-[#07070c] px-3 text-xs text-white placeholder-zinc-600 focus:border-purple-400 focus:outline-none"
              />
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-zinc-200">
                <input
                  type="checkbox"
                  checked={reelDraft.featured}
                  onChange={(e) => setReelDraft({ ...reelDraft, featured: e.target.checked })}
                  className="h-4 w-4 accent-purple-500"
                />
                <span>Featured</span>
              </label>
            </div>
          </div>

          <button
            type="submit"
            disabled={reelSaving}
            className="btn-brand-gradient flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
          >
            <Film className="h-4 w-4" aria-hidden="true" />
            {reelSaving ? 'Publishing Reel...' : 'Publish Reel'}
          </button>
        </form>

        {/* BOX 2: WEBSITE UPLOAD */}
        <form
          onSubmit={handleSiteSubmit}
          className="flex flex-col justify-between space-y-5 rounded-2xl border border-blue-500/35 bg-gradient-to-b from-blue-950/20 via-[#0d0d17] to-[#0a0a12] p-6"
        >
          <div className="space-y-4">
            <div className="flex items-center gap-3 border-b border-white/[0.08] pb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-blue-400/35 bg-blue-600/20">
                <Globe className="h-5 w-5 text-blue-300" aria-hidden="true" />
              </div>
              <div>
                <h3 className="font-display text-lg font-semibold text-white">
                  Website Upload
                </h3>
                <p className="text-xs text-zinc-400">
                  Upload a preview image and live website URL.
                </p>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Website Name *
              </label>
              <input
                type="text"
                required
                value={siteDraft.name}
                onChange={(e) => setSiteDraft({ ...siteDraft, name: e.target.value })}
                placeholder="e.g. Modern Cafe Landing Page"
                className="h-10 w-full rounded-lg border border-white/10 bg-[#07070c] px-3 text-sm text-white placeholder-zinc-600 focus:border-blue-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Short Description *
              </label>
              <textarea
                rows={2}
                required
                value={siteDraft.description}
                onChange={(e) => setSiteDraft({ ...siteDraft, description: e.target.value })}
                placeholder="Describe the website features, design, or goals..."
                className="w-full rounded-lg border border-white/10 bg-[#07070c] px-3 py-2 text-sm text-white placeholder-zinc-600 focus:border-blue-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Website Link
              </label>
              <div className="relative">
                <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  type="url"
                  value={siteDraft.linkUrl}
                  onChange={(e) => setSiteDraft({ ...siteDraft, linkUrl: e.target.value })}
                  placeholder="https://client-website.com"
                  className="h-10 w-full rounded-lg border border-white/10 bg-[#07070c] pl-9 pr-3 text-sm text-white placeholder-zinc-600 focus:border-blue-400 focus:outline-none"
                />
              </div>
            </div>

            {/* Website Preview Image */}
            <div className="space-y-3 rounded-xl border border-white/[0.08] bg-[#08080f] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-white">Preview Image</p>
                  <p className="text-[11px] text-zinc-500">Shown directly on the website home page.</p>
                </div>
                <MediaUploader
                  token={token}
                  accept="image"
                  label={siteDraft.thumbnailUrl ? 'Replace Preview Image' : 'Upload Preview Image'}
                  onUploaded={(urls) =>
                    setSiteDraft((prev) => ({ ...prev, thumbnailUrl: urls[0] || '' }))
                  }
                />
              </div>
              {siteDraft.thumbnailUrl ? (
                <div className="flex items-center gap-3">
                  <MediaFrame
                    src={siteDraft.thumbnailUrl}
                    alt="Website preview image"
                    className="h-20 w-28 rounded-lg border border-white/15"
                  />
                  <button
                    type="button"
                    onClick={() => setSiteDraft({ ...siteDraft, thumbnailUrl: '' })}
                    className="cursor-pointer text-xs text-zinc-400 hover:text-red-400"
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <p className="text-[11px] text-zinc-500">
                  Upload any image to display as this website’s preview on your portfolio.
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <input
                type="text"
                value={siteDraft.clientName}
                onChange={(e) => setSiteDraft({ ...siteDraft, clientName: e.target.value })}
                placeholder="Client name (optional)"
                className="h-9 flex-1 rounded-lg border border-white/10 bg-[#07070c] px-3 text-xs text-white placeholder-zinc-600 focus:border-blue-400 focus:outline-none"
              />
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-zinc-200">
                <input
                  type="checkbox"
                  checked={siteDraft.featured}
                  onChange={(e) => setSiteDraft({ ...siteDraft, featured: e.target.checked })}
                  className="h-4 w-4 accent-blue-500"
                />
                <span>Featured</span>
              </label>
            </div>
          </div>

          <button
            type="submit"
            disabled={siteSaving}
            className="dock-item flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-60"
          >
            <Globe className="h-4 w-4" aria-hidden="true" />
            {siteSaving ? 'Publishing Website...' : 'Publish Website'}
          </button>
        </form>
      </div>

      {/* Edit / Replace Project Modal */}
      {editing && (() => {
        const isWebsite = editing.draft.category === 'Websites';
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-project-title"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setEditing(null);
                setModalConfirmDelete(false);
              }
            }}
          >
            <form
              onSubmit={handleEditSubmit}
              className="max-h-[90vh] w-full max-w-2xl space-y-5 overflow-y-auto rounded-2xl border border-white/15 bg-[#0e132b] p-6 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] pb-4">
                <div>
                  <h3
                    id="edit-project-title"
                    className="font-display text-xl font-semibold text-white"
                  >
                    Edit & Replace Project
                  </h3>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    Add or replace the preview image, update the link or details, or delete permanently.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditing(null);
                    setModalConfirmDelete(false);
                  }}
                  className="cursor-pointer rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-white/10 hover:text-white"
                  aria-label="Close editor"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-300">
                    Project Name *
                  </label>
                  <input
                    required
                    value={editing.draft.name}
                    onChange={(e) =>
                      setEditing({ ...editing, draft: { ...editing.draft, name: e.target.value } })
                    }
                    placeholder="Project name"
                    className="h-10 w-full rounded-lg border border-white/15 bg-[#070b1a] px-3 text-sm text-white focus:border-cyan-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-300">
                    Project Type / Category
                  </label>
                  <select
                    value={editing.draft.category}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        draft: { ...editing.draft, category: e.target.value as ProjectCategory },
                      })
                    }
                    className="h-10 w-full cursor-pointer rounded-lg border border-white/15 bg-[#070b1a] px-3 text-sm text-white focus:border-cyan-400 focus:outline-none"
                  >
                    {ALL_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-300">
                    Client Name
                  </label>
                  <input
                    type="text"
                    value={editing.draft.clientName}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        draft: { ...editing.draft, clientName: e.target.value },
                      })
                    }
                    placeholder="e.g. Ember Table Bistro"
                    className="h-10 w-full rounded-lg border border-white/15 bg-[#070b1a] px-3 text-sm text-white placeholder-zinc-500 focus:border-cyan-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-300">
                    Project Date
                  </label>
                  <input
                    type="date"
                    value={editing.draft.date}
                    onChange={(e) =>
                      setEditing({ ...editing, draft: { ...editing.draft, date: e.target.value } })
                    }
                    className="h-10 w-full rounded-lg border border-white/15 bg-[#070b1a] px-3 text-sm text-white focus:border-cyan-400 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Short Description *
                </label>
                <textarea
                  required
                  rows={3}
                  value={editing.draft.description}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      draft: { ...editing.draft, description: e.target.value },
                    })
                  }
                  placeholder="Short description"
                  className="w-full rounded-lg border border-white/15 bg-[#070b1a] px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  {isWebsite ? 'Live Website Link' : 'Reel / Instagram Link'}
                </label>
                <div className="relative">
                  <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <input
                    type="url"
                    value={editing.draft.linkUrl}
                    onChange={(e) =>
                      setEditing({ ...editing, draft: { ...editing.draft, linkUrl: e.target.value } })
                    }
                    placeholder={isWebsite ? 'https://client-website.com' : 'https://instagram.com/reel/...'}
                    className="h-10 w-full rounded-lg border border-white/15 bg-[#070b1a] pl-9 pr-3 text-sm text-white placeholder-zinc-500 focus:border-cyan-400 focus:outline-none"
                  />
                </div>
              </div>

              {/* Preview Image Upload / Replace / Remove */}
              <div
                ref={editThumbSectionRef}
                className={`space-y-3 rounded-xl border p-4 ${
                  editing.focusThumbnail && !editing.draft.thumbnailUrl
                    ? 'border-amber-400/60 bg-amber-950/20'
                    : 'border-white/10 bg-[#090d22]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-white">Preview Image</p>
                    <p className="text-[11px] text-zinc-400">
                      {editing.draft.thumbnailUrl
                        ? 'Upload a new image to replace the current preview image.'
                        : 'No preview image uploaded yet — choose an image file below.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <MediaUploader
                      token={token}
                      accept="image"
                      label={editing.draft.thumbnailUrl ? 'Replace Preview Image' : 'Upload Preview Image'}
                      onUploaded={(urls) =>
                        setEditing((curr) =>
                          curr
                            ? {
                                ...curr,
                                draft: {
                                  ...curr.draft,
                                  thumbnailUrl: urls[0] || curr.draft.thumbnailUrl,
                                },
                              }
                            : curr,
                        )
                      }
                    />
                    {editing.draft.thumbnailUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setEditing({ ...editing, draft: { ...editing.draft, thumbnailUrl: '' } })
                        }
                        className="inline-flex min-h-[38px] cursor-pointer items-center rounded-lg border border-rose-500/35 px-3 py-2 text-xs font-medium text-rose-300 transition-colors hover:bg-rose-500/15"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>

                {editing.draft.thumbnailUrl ? (
                  <MediaFrame
                    src={editing.draft.thumbnailUrl}
                    alt="Editing preview image"
                    className="aspect-[16/10] w-full max-w-xs rounded-xl border border-white/15"
                  />
                ) : (
                  <div className="flex h-24 w-40 flex-col items-center justify-center rounded-xl border border-dashed border-amber-400/40 bg-amber-950/20 text-xs text-amber-200">
                    <ImagePlus className="mb-1.5 h-5 w-5" aria-hidden="true" />
                    <span>No preview image</span>
                  </div>
                )}
              </div>

              {/* Optional Video File for Reels / non-Website projects */}
              {!isWebsite && (
                <div className="space-y-3 rounded-xl border border-white/10 bg-[#090d22] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-white">Reel Video File (Optional)</p>
                      <p className="text-[11px] text-zinc-400">
                        {editing.draft.videoUrl
                          ? 'Upload another video to replace it, or remove the current file.'
                          : 'Attach an MP4, WebM, or MOV file to play directly on the portfolio.'}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <MediaUploader
                        token={token}
                        accept="video"
                        label={editing.draft.videoUrl ? 'Replace Video' : 'Upload Video'}
                        onUploaded={(urls) =>
                          setEditing((curr) =>
                            curr
                              ? {
                                  ...curr,
                                  draft: { ...curr.draft, videoUrl: urls[0] || curr.draft.videoUrl },
                                }
                              : curr,
                          )
                        }
                      />
                      {editing.draft.videoUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            setEditing({ ...editing, draft: { ...editing.draft, videoUrl: '' } })
                          }
                          className="inline-flex min-h-[38px] cursor-pointer items-center rounded-lg border border-rose-500/35 px-3 py-2 text-xs font-medium text-rose-300 transition-colors hover:bg-rose-500/15"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      type="url"
                      value={editing.draft.videoUrl}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          draft: { ...editing.draft, videoUrl: e.target.value },
                        })
                      }
                      placeholder="Or paste direct video URL"
                      className="h-9 min-w-[200px] flex-1 rounded-lg border border-white/15 bg-[#070b1a] px-3 text-xs text-white placeholder-zinc-500 focus:border-purple-400 focus:outline-none"
                    />
                    {editing.draft.videoUrl && (
                      <a
                        href={safeHref(editing.draft.videoUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-cyan-300 underline hover:text-white"
                      >
                        <Video className="h-3.5 w-3.5" aria-hidden="true" />
                        Preview
                      </a>
                    )}
                  </div>
                </div>
              )}

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-zinc-200">
                <input
                  type="checkbox"
                  checked={editing.draft.featured}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      draft: { ...editing.draft, featured: e.target.checked },
                    })
                  }
                  className="h-4 w-4 accent-cyan-400"
                />
                <span>Pin as Featured on the portfolio</span>
              </label>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-4">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="submit"
                    disabled={editSaving}
                    className="btn-brand-gradient min-h-[42px] cursor-pointer rounded-xl px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
                  >
                    {editSaving ? 'Saving...' : 'Save Changes'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(null);
                      setModalConfirmDelete(false);
                    }}
                    className="min-h-[42px] cursor-pointer rounded-xl border border-white/15 px-4 py-2 text-sm font-medium text-zinc-300 transition-colors hover:bg-white/10 hover:text-white"
                  >
                    Cancel
                  </button>
                </div>

                {modalConfirmDelete ? (
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleDelete(editing.id)}
                      className="min-h-[40px] cursor-pointer rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-500"
                    >
                      Confirm Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setModalConfirmDelete(false)}
                      className="min-h-[40px] cursor-pointer rounded-xl border border-white/15 px-3 py-2 text-xs text-zinc-300 hover:bg-white/10"
                    >
                      Keep
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setModalConfirmDelete(true)}
                    className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-rose-500/35 px-3.5 py-2 text-xs font-medium text-rose-300 transition-colors hover:bg-rose-500/15"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Delete Permanently
                  </button>
                )}
              </div>
            </form>
          </div>
        );
      })()}

      {/* Existing Projects List */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-lg font-semibold text-white">
            Published Projects ({projects.length})
          </h3>
          <p className="text-xs text-zinc-400">
            Click <span className="font-medium text-cyan-300">Edit</span> on any project to add or replace its preview image, update details, or delete it permanently.
          </p>
        </div>
        <div className="overflow-x-auto rounded-2xl border border-white/[0.08] bg-[#0c0c12]">
          <table className="w-full min-w-[660px] text-left text-sm">
            <thead>
              <tr className="border-b border-white/[0.08] text-xs font-medium text-zinc-400">
                <th className="px-5 py-3.5">Project</th>
                <th className="px-4 py-3.5">Type</th>
                <th className="px-4 py-3.5">Link</th>
                <th className="px-4 py-3.5">Featured</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {projects.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-sm text-zinc-400">
                    No projects uploaded yet. Use the Reels or Website upload boxes above to publish your first project.
                  </td>
                </tr>
              ) : (
                projects.map((p) => {
                  const thumb = p.thumbnailUrl || p.mediaUrls?.[0] || '';
                  const activeLink = safeHref(p.category === 'Websites' ? p.websiteUrl : p.reelUrl);
                  return (
                    <tr key={p.id} className="transition-colors hover:bg-white/[0.02]">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3.5">
                          <MediaFrame
                            src={thumb}
                            alt={p.name}
                            className="h-12 w-16 shrink-0 rounded-lg border border-white/10"
                          />
                          <div className="min-w-0">
                            <p className="truncate font-medium text-white">{p.name}</p>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2">
                              <span className="truncate text-xs text-zinc-400">
                                {p.clientName || 'Instant Cuts'}
                              </span>
                              {!thumb && (
                                <button
                                  type="button"
                                  onClick={() => openEdit(p, true)}
                                  className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-amber-300 underline hover:text-amber-200"
                                >
                                  <ImagePlus className="h-3 w-3" aria-hidden="true" />
                                  Add preview image
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-zinc-300">{p.category}</td>
                      <td className="px-4 py-3.5 text-xs">
                        {activeLink ? (
                          <a
                            href={activeLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-cyan-300 underline hover:text-white"
                          >
                            Open Link
                          </a>
                        ) : (
                          <span className="text-zinc-600">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <button
                          type="button"
                          onClick={() => void toggleFeatured(p)}
                          className={`inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium transition-colors ${
                            p.featured ? 'text-cyan-300' : 'text-zinc-500 hover:text-zinc-300'
                          }`}
                        >
                          <Star
                            className={`h-3.5 w-3.5 ${p.featured ? 'fill-cyan-400' : ''}`}
                            aria-hidden="true"
                          />
                          <span>{p.featured ? 'Featured' : 'Standard'}</span>
                        </button>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-cyan-400/35 bg-cyan-500/10 px-3 text-xs font-medium text-cyan-200 transition-colors hover:bg-cyan-500/20 hover:text-white"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Edit</span>
                          </button>
                          {confirmDeleteId === p.id ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => void handleDelete(p.id)}
                                className="cursor-pointer rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
                              >
                                Delete Permanently
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="cursor-pointer rounded-lg border border-white/15 px-2.5 py-1.5 text-xs text-zinc-300 hover:bg-white/10"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(p.id)}
                              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 px-2.5 text-xs font-medium text-zinc-300 transition-colors hover:border-rose-500/40 hover:bg-rose-600/15 hover:text-rose-300"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Delete</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
