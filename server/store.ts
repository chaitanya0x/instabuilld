import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { PublicAnalytics, SiteData } from '../src/types.ts';
import { createDefaultCmsData, type StoredCmsData } from './defaultData.ts';

const SEED_DATA_DIR = path.resolve(process.cwd(), 'data');
export const DATA_DIR = process.env.VERCEL
  ? path.resolve('/tmp', 'instant-cuts-data')
  : SEED_DATA_DIR;
export const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const SEED_CMS_FILE = path.resolve(SEED_DATA_DIR, 'cms.json');
const SEED_AUTH_FILE = path.resolve(SEED_DATA_DIR, 'auth.json');
const CMS_FILE = path.resolve(DATA_DIR, 'cms.json');
const AUTH_FILE = path.resolve(DATA_DIR, 'auth.json');

export interface StoredAuth {
  salt?: string;
  hash?: string;
  createdAt?: string;
  securityQuestion?: string;
  securityAnswerSalt?: string;
  securityAnswerHash?: string;
  passwordUpdatedByReset?: boolean;
}

function ensureDirectories(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

function atomicWriteJson(filePath: string, data: unknown): void {
  ensureDirectories();
  const tmpPath = `${filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

export function loadCmsData(): StoredCmsData {
  ensureDirectories();
  if (!fs.existsSync(CMS_FILE)) {
    if (DATA_DIR !== SEED_DATA_DIR && fs.existsSync(SEED_CMS_FILE)) {
      try {
        fs.copyFileSync(SEED_CMS_FILE, CMS_FILE);
      } catch {
        // Fall through to default seed creation
      }
    }
  }
  if (!fs.existsSync(CMS_FILE)) {
    const seeded = createDefaultCmsData();
    atomicWriteJson(CMS_FILE, seeded);
    return seeded;
  }
  try {
    const raw = fs.readFileSync(CMS_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredCmsData>;
    const fallback = createDefaultCmsData();
    return {
      hero: parsed.hero ?? fallback.hero,
      services: Array.isArray(parsed.services) ? parsed.services : fallback.services,
      pricing: Array.isArray(parsed.pricing) ? parsed.pricing : fallback.pricing,
      projects: Array.isArray(parsed.projects) ? parsed.projects : fallback.projects,
      whyChoose: Array.isArray(parsed.whyChoose) ? parsed.whyChoose : fallback.whyChoose,
      testimonials: Array.isArray(parsed.testimonials)
        ? parsed.testimonials
        : fallback.testimonials,
      contact: parsed.contact ?? fallback.contact,
      inquiries: Array.isArray(parsed.inquiries) ? parsed.inquiries : [],
      monthlyVisitors:
        parsed.monthlyVisitors && typeof parsed.monthlyVisitors === 'object'
          ? parsed.monthlyVisitors
          : fallback.monthlyVisitors,
    };
  } catch {
    const seeded = createDefaultCmsData();
    atomicWriteJson(CMS_FILE, seeded);
    return seeded;
  }
}

export function saveCmsData(data: StoredCmsData): void {
  atomicWriteJson(CMS_FILE, data);
}

export function loadStoredAuth(): StoredAuth | null {
  ensureDirectories();
  if (!fs.existsSync(AUTH_FILE)) {
    if (DATA_DIR !== SEED_DATA_DIR && fs.existsSync(SEED_AUTH_FILE)) {
      try {
        fs.copyFileSync(SEED_AUTH_FILE, AUTH_FILE);
      } catch {
        // Ignore copy failure and fall back to server verifier
      }
    }
  }
  if (!fs.existsSync(AUTH_FILE)) {
    return null;
  }
  try {
    const raw = fs.readFileSync(AUTH_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredAuth>;
    const hasPasswordHash =
      typeof parsed.salt === 'string' &&
      parsed.salt.length > 0 &&
      typeof parsed.hash === 'string' &&
      parsed.hash.length > 0;
    const hasSecurityAnswer =
      typeof parsed.securityQuestion === 'string' &&
      parsed.securityQuestion.length > 0 &&
      typeof parsed.securityAnswerSalt === 'string' &&
      parsed.securityAnswerSalt.length > 0 &&
      typeof parsed.securityAnswerHash === 'string' &&
      parsed.securityAnswerHash.length > 0;
    if (!hasPasswordHash && !hasSecurityAnswer) {
      return null;
    }
    return {
      salt: hasPasswordHash ? parsed.salt : undefined,
      hash: hasPasswordHash ? parsed.hash : undefined,
      createdAt:
        typeof parsed.createdAt === 'string' ? parsed.createdAt : new Date().toISOString(),
      securityQuestion: hasSecurityAnswer ? parsed.securityQuestion : undefined,
      securityAnswerSalt: hasSecurityAnswer ? parsed.securityAnswerSalt : undefined,
      securityAnswerHash: hasSecurityAnswer ? parsed.securityAnswerHash : undefined,
      passwordUpdatedByReset: Boolean(parsed.passwordUpdatedByReset),
    };
  } catch {
    return null;
  }
}

export function saveStoredAuth(password: string, options?: { updatedByReset?: boolean }): StoredAuth {
  ensureDirectories();
  const existing = loadStoredAuth();
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  const record: StoredAuth = {
    ...(existing ?? {}),
    salt,
    hash,
    createdAt: existing?.createdAt ?? new Date().toISOString(),
    passwordUpdatedByReset: options?.updatedByReset ?? false,
  };
  atomicWriteJson(AUTH_FILE, record);
  return record;
}

export function saveSecurityQuestion(question: string, answer: string): StoredAuth {
  ensureDirectories();
  const existing = loadStoredAuth();
  const normalizedAnswer = answer.trim().toLowerCase();
  const securityAnswerSalt = crypto.randomBytes(16).toString('hex');
  const securityAnswerHash = crypto
    .scryptSync(normalizedAnswer, securityAnswerSalt, 64)
    .toString('hex');
  const record: StoredAuth = {
    ...(existing ?? {}),
    securityQuestion: question.trim(),
    securityAnswerSalt,
    securityAnswerHash,
  };
  atomicWriteJson(AUTH_FILE, record);
  return record;
}

export function verifyScryptPassword(password: string, record: StoredAuth): boolean {
  if (!record.salt || !record.hash) {
    return false;
  }
  const derived = crypto.scryptSync(password, record.salt, 64);
  const expected = Buffer.from(record.hash, 'hex');
  if (derived.length !== expected.length) {
    return false;
  }
  return crypto.timingSafeEqual(derived, expected);
}

export function verifySecurityAnswer(answer: string, record: StoredAuth): boolean {
  if (!record.securityAnswerSalt || !record.securityAnswerHash) {
    return false;
  }
  const normalized = answer.trim().toLowerCase();
  if (!normalized) return false;
  const derived = crypto.scryptSync(normalized, record.securityAnswerSalt, 64);
  const expected = Buffer.from(record.securityAnswerHash, 'hex');
  if (derived.length !== expected.length) {
    return false;
  }
  return crypto.timingSafeEqual(derived, expected);
}

export function verifyEnvPassword(candidate: string, configured: string): boolean {
  const a = crypto.createHash('sha256').update(candidate).digest();
  const b = crypto.createHash('sha256').update(configured).digest();
  return crypto.timingSafeEqual(a, b);
}

export function getMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function computeAnalytics(data: StoredCmsData): PublicAnalytics {
  const monthKey = getMonthKey();
  const totalReels = data.projects.filter(
    (p) =>
      p.category === 'Reels' ||
      p.category === 'Restaurant' ||
      p.category === 'Product' ||
      p.category === 'Advertisement',
  ).length;
  const totalWebsites = data.projects.filter((p) => p.category === 'Websites').length;
  const openEnquiries = data.inquiries.filter((i) => i.status === 'pending').length;
  return {
    totalProjects: data.projects.length,
    totalReels,
    totalWebsites,
    totalEnquiries: data.inquiries.length,
    openEnquiries,
    monthlyVisitors: data.monthlyVisitors[monthKey] ?? 0,
  };
}

export function toPublicSiteData(data: StoredCmsData): SiteData {
  // Always return projects with featured first, then newest
  const sortedProjects = [...data.projects].sort((a, b) => {
    if (a.featured !== b.featured) return a.featured ? -1 : 1;
    return b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);
  });
  return {
    hero: data.hero,
    services: [...data.services].sort((a, b) => a.order - b.order),
    pricing: data.pricing,
    projects: sortedProjects,
    whyChoose: data.whyChoose,
    testimonials: data.testimonials,
    contact: data.contact,
    analytics: computeAnalytics(data),
  };
}

export function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

export function sanitizeStringArray(value: unknown, maxItems = 20, maxItemLen = 120): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim().slice(0, maxItemLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

const SAFE_IMAGE_DATA_URL = /^data:image\/(?:jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/;

export function sanitizeSafeUrl(value: unknown, allowRelative = true): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (allowRelative && SAFE_IMAGE_DATA_URL.test(trimmed)) {
    return trimmed.length <= 2_500_000 ? trimmed : '';
  }
  if (
    allowRelative &&
    (trimmed.startsWith('/api/uploads/') ||
      trimmed.startsWith('/src/assets/') ||
      trimmed.startsWith('/assets/'))
  ) {
    if (trimmed.includes('..')) return '';
    return trimmed.slice(0, 500);
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().slice(0, 500);
    }
    return '';
  } catch {
    return '';
  }
}

export function resolveSafeUploadPath(filename: string): string | null {
  if (!filename || !/^[a-zA-Z0-9._-]+$/.test(filename)) {
    return null;
  }
  const resolved = path.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    return null;
  }
  return resolved;
}
