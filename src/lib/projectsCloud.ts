import {
  Timestamp,
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import type { ProjectCategory, ProjectItem } from '../types';
import { OperationType, db, handleFirestoreError } from './firebase';

// Validation constants synchronized verbatim with firebase-blueprint.json & firestore.rules
export const PROJECTS_COLLECTION = 'projects';
export const META_COLLECTION = 'meta';
export const PROJECTS_STATE_DOC = 'projectsState';

export const MAX_ID_LEN = 128;
export const MAX_NAME_LEN = 120;
export const MAX_DESC_LEN = 800;
export const MAX_CLIENT_LEN = 100;
export const MAX_PREVIEW_LEN = 450_000;
export const MAX_URL_LEN = 500;
export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const SAFE_IMAGE_DATA_PATTERN =
  /^data:image\/(?:jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/;
export const SAFE_RELATIVE_PATH_PATTERN = /^\/(?:src\/assets|assets|api\/uploads)\/[a-zA-Z0-9_./-]+$/;
export const VALID_CATEGORIES = new Set<ProjectCategory>([
  'Reels',
  'Websites',
  'Branding',
  'Advertisement',
  'Restaurant',
  'Product',
]);

export function sanitizePreviewUrlForCloud(url?: string): string {
  const trimmed = (url || '').trim();
  if (!trimmed || trimmed.includes('..')) return '';
  if (trimmed.length > MAX_PREVIEW_LEN) {
    throw new Error('Preview image is too large for cloud storage. Please pick a smaller image.');
  }
  if (
    SAFE_IMAGE_DATA_PATTERN.test(trimmed) ||
    SAFE_RELATIVE_PATH_PATTERN.test(trimmed) ||
    /^https?:\/\/.+/.test(trimmed)
  ) {
    return trimmed;
  }
  return '';
}

export function sanitizeExternalLinkForCloud(url?: string): string {
  const trimmed = (url || '').trim();
  if (!trimmed) return '';
  if (trimmed.length > MAX_URL_LEN) return trimmed.slice(0, MAX_URL_LEN);
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().slice(0, MAX_URL_LEN);
    }
    return '';
  } catch {
    return '';
  }
}

export function sanitizeDateForCloud(dateStr?: string): string {
  const trimmed = (dateStr || '').trim();
  if (DATE_PATTERN.test(trimmed)) return trimmed;
  return new Date().toISOString().slice(0, 10);
}

function generateProjectId(): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 12)
      : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return `proj-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, MAX_ID_LEN);
}

export interface ProjectDraftInput {
  name: string;
  description: string;
  clientName?: string;
  category: ProjectCategory;
  date?: string;
  thumbnailUrl?: string;
  videoUrl?: string;
  websiteUrl?: string;
  reelUrl?: string;
  featured?: boolean;
}

export function sortProjects(projects: ProjectItem[]): ProjectItem[] {
  return [...projects].sort((a, b) => {
    if (a.featured !== b.featured) return a.featured ? -1 : 1;
    return b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);
  });
}

function docToProject(snap: QueryDocumentSnapshot): ProjectItem {
  const d = snap.data() as Record<string, unknown>;
  const createdRaw = d.createdAt;
  const createdAt =
    createdRaw instanceof Timestamp
      ? createdRaw.toDate().toISOString()
      : typeof createdRaw === 'string'
        ? createdRaw
        : new Date().toISOString();
  const categoryRaw = typeof d.category === 'string' ? (d.category as ProjectCategory) : 'Reels';
  const category: ProjectCategory = VALID_CATEGORIES.has(categoryRaw) ? categoryRaw : 'Reels';
  const thumb = typeof d.thumbnailUrl === 'string' ? d.thumbnailUrl : '';
  const mediaList = Array.isArray(d.mediaUrls)
    ? d.mediaUrls.filter((u): u is string => typeof u === 'string').slice(0, 1)
    : thumb
      ? [thumb]
      : [];

  return {
    id: typeof d.id === 'string' ? d.id : snap.id,
    name: typeof d.name === 'string' ? d.name : 'Untitled Project',
    description: typeof d.description === 'string' ? d.description : '',
    clientName: typeof d.clientName === 'string' && d.clientName ? d.clientName : undefined,
    category,
    date: typeof d.date === 'string' ? d.date : new Date().toISOString().slice(0, 10),
    thumbnailUrl: thumb || mediaList[0] || '',
    mediaUrls: mediaList.length > 0 ? mediaList : thumb ? [thumb] : [],
    videoUrl: typeof d.videoUrl === 'string' && d.videoUrl ? d.videoUrl : undefined,
    websiteUrl: typeof d.websiteUrl === 'string' && d.websiteUrl ? d.websiteUrl : undefined,
    reelUrl: typeof d.reelUrl === 'string' && d.reelUrl ? d.reelUrl : undefined,
    featured: Boolean(d.featured),
    createdAt,
  };
}

export async function fetchProjectsInitializedFlag(): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, META_COLLECTION, PROJECTS_STATE_DOC));
    return snap.exists() && Boolean(snap.data()?.initialized);
  } catch {
    return false;
  }
}

export function subscribePublicProjects(
  onProjects: (projects: ProjectItem[], initialized: boolean) => void,
  onError?: (err: unknown) => void,
): () => void {
  let metaInitialized = false;
  let active = true;

  void fetchProjectsInitializedFlag().then((flag) => {
    metaInitialized = flag;
  });

  const q = query(
    collection(db, PROJECTS_COLLECTION),
    where('isPublic', '==', true),
    limit(50),
  );

  const unsubscribe = onSnapshot(
    q,
    (snapshot) => {
      if (!active) return;
      const items = sortProjects(snapshot.docs.map(docToProject));
      onProjects(items, metaInitialized || items.length > 0);
    },
    (error) => {
      if (!active) return;
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, PROJECTS_COLLECTION);
      } catch {
        // Error logged by handleFirestoreError; avoid unhandled snapshot crash
      }
    },
  );

  return () => {
    active = false;
    unsubscribe();
  };
}

export async function createCloudProject(
  input: ProjectDraftInput,
  ownerUid: string,
): Promise<ProjectItem> {
  const id = generateProjectId();
  const name = input.name.trim().slice(0, MAX_NAME_LEN);
  const description = input.description.trim().slice(0, MAX_DESC_LEN);
  if (!name || !description) {
    throw new Error('Project name and description are required.');
  }

  const category: ProjectCategory = VALID_CATEGORIES.has(input.category) ? input.category : 'Reels';
  const clientName = (input.clientName || '').trim().slice(0, MAX_CLIENT_LEN);
  const date = sanitizeDateForCloud(input.date);
  const thumbnailUrl = sanitizePreviewUrlForCloud(input.thumbnailUrl);
  const mediaUrls: string[] = [];
  const videoUrl =
    category === 'Websites' ? '' : sanitizeExternalLinkForCloud(input.videoUrl) || (input.videoUrl?.startsWith('/api/uploads/') ? input.videoUrl.slice(0, MAX_URL_LEN) : '');
  const websiteUrl = category === 'Websites' ? sanitizeExternalLinkForCloud(input.websiteUrl) : '';
  const reelUrl = category === 'Websites' ? '' : sanitizeExternalLinkForCloud(input.reelUrl);
  const featured = Boolean(input.featured);

  const projectPath = `${PROJECTS_COLLECTION}/${id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, PROJECTS_COLLECTION, id), {
      id,
      name,
      description,
      clientName,
      category,
      date,
      thumbnailUrl,
      mediaUrls,
      videoUrl,
      websiteUrl,
      reelUrl,
      featured,
      isPublic: true,
      ownerUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, META_COLLECTION, PROJECTS_STATE_DOC), {
      initialized: true,
      updatedBy: ownerUid,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, projectPath);
  }

  return {
    id,
    name,
    description,
    clientName: clientName || undefined,
    category,
    date,
    thumbnailUrl,
    mediaUrls,
    videoUrl: videoUrl || undefined,
    websiteUrl: websiteUrl || undefined,
    reelUrl: reelUrl || undefined,
    featured,
    createdAt: new Date().toISOString(),
  };
}

export async function updateCloudProject(
  id: string,
  patch: Partial<ProjectDraftInput>,
): Promise<void> {
  if (!ID_PATTERN.test(id) || id.length > MAX_ID_LEN) {
    throw new Error('Invalid project ID.');
  }
  const updates: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (patch.name !== undefined) {
    const name = patch.name.trim().slice(0, MAX_NAME_LEN);
    if (!name) throw new Error('Project name is required.');
    updates.name = name;
  }
  if (patch.description !== undefined) {
    const description = patch.description.trim().slice(0, MAX_DESC_LEN);
    if (!description) throw new Error('Project description is required.');
    updates.description = description;
  }
  if (patch.clientName !== undefined) {
    updates.clientName = patch.clientName.trim().slice(0, MAX_CLIENT_LEN);
  }
  if (patch.category !== undefined) {
    updates.category = VALID_CATEGORIES.has(patch.category) ? patch.category : 'Reels';
  }
  if (patch.date !== undefined) {
    updates.date = sanitizeDateForCloud(patch.date);
  }
  if (patch.thumbnailUrl !== undefined) {
    const thumb = sanitizePreviewUrlForCloud(patch.thumbnailUrl);
    updates.thumbnailUrl = thumb;
    updates.mediaUrls = [];
  }
  if (patch.videoUrl !== undefined) {
    const vid = patch.videoUrl.trim();
    updates.videoUrl = vid.startsWith('/api/uploads/')
      ? vid.slice(0, MAX_URL_LEN)
      : sanitizeExternalLinkForCloud(vid);
  }
  if (patch.websiteUrl !== undefined) {
    updates.websiteUrl = sanitizeExternalLinkForCloud(patch.websiteUrl);
  }
  if (patch.reelUrl !== undefined) {
    updates.reelUrl = sanitizeExternalLinkForCloud(patch.reelUrl);
  }
  if (patch.featured !== undefined) {
    updates.featured = Boolean(patch.featured);
  }

  const projectPath = `${PROJECTS_COLLECTION}/${id}`;
  try {
    await updateDoc(doc(db, PROJECTS_COLLECTION, id), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, projectPath);
  }
}

export async function deleteCloudProject(id: string, ownerUid: string): Promise<void> {
  if (!ID_PATTERN.test(id) || id.length > MAX_ID_LEN) {
    throw new Error('Invalid project ID.');
  }
  const projectPath = `${PROJECTS_COLLECTION}/${id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, PROJECTS_COLLECTION, id));
    batch.set(doc(db, META_COLLECTION, PROJECTS_STATE_DOC), {
      initialized: true,
      updatedBy: ownerUid,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, projectPath);
  }
}

export async function importProjectsToCloud(
  projects: ProjectItem[],
  ownerUid: string,
): Promise<number> {
  const capped = projects.slice(0, 10);
  try {
    const batch = writeBatch(db);
    for (const p of capped) {
      const safeId = p.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, MAX_ID_LEN) || generateProjectId();
      const thumb = sanitizePreviewUrlForCloud(p.thumbnailUrl || p.mediaUrls?.[0] || '');
      const category: ProjectCategory = VALID_CATEGORIES.has(p.category) ? p.category : 'Reels';
      batch.set(doc(db, PROJECTS_COLLECTION, safeId), {
        id: safeId,
        name: p.name.trim().slice(0, MAX_NAME_LEN) || 'Project',
        description: p.description.trim().slice(0, MAX_DESC_LEN) || 'Instant Cuts project.',
        clientName: (p.clientName || '').trim().slice(0, MAX_CLIENT_LEN),
        category,
        date: sanitizeDateForCloud(p.date),
        thumbnailUrl: thumb,
        mediaUrls: [],
        videoUrl: p.videoUrl ? sanitizeExternalLinkForCloud(p.videoUrl) : '',
        websiteUrl: category === 'Websites' ? sanitizeExternalLinkForCloud(p.websiteUrl) : '',
        reelUrl: category === 'Websites' ? '' : sanitizeExternalLinkForCloud(p.reelUrl),
        featured: Boolean(p.featured),
        isPublic: true,
        ownerUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(doc(db, META_COLLECTION, PROJECTS_STATE_DOC), {
      initialized: true,
      updatedBy: ownerUid,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return capped.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, PROJECTS_COLLECTION);
  }
}
