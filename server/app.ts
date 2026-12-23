import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import type {
  InquiryItem,
  PricingPlan,
  ProjectCategory,
  ProjectItem,
  ServiceItem,
  TestimonialItem,
} from '../src/types.ts';
import type { StoredCmsData } from './defaultData.ts';
import {
  DATA_DIR,
  UPLOADS_DIR,
  computeAnalytics,
  getMonthKey,
  loadCmsData,
  loadStoredAuth,
  resolveSafeUploadPath,
  sanitizeSafeUrl,
  sanitizeStringArray,
  sanitizeText,
  saveCmsData,
  saveStoredAuth,
  toPublicSiteData,
  verifyEnvPassword,
  verifyScryptPassword,
  verifySecurityAnswer,
} from './store.ts';
import { DEFAULT_AUTH_VERIFIER } from './authDefaults.ts';
import {
  getPublicPushConfig,
  removePushSubscription,
  savePushSubscription,
  sendPushNotification,
} from './notifications.ts';

const isVercel = Boolean(process.env.VERCEL);

const SESSION_SECRET_FILE = path.resolve(DATA_DIR, 'session-secret.key');
const SESSIONS_FILE = path.resolve(DATA_DIR, 'sessions.json');
const MAX_ACTIVE_SESSIONS = 200;
const MAX_REVOKED_SESSIONS = 500;

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function atomicWritePrivateFile(filePath: string, content: string): void {
  ensureDataDir();
  const tmpPath = `${filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, content, { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpPath, filePath);
}

function loadOrCreateSessionSecret(): string {
  const envSecret = (process.env.SESSION_SECRET || '').trim();
  if (envSecret.length >= 16) {
    return envSecret;
  }
  try {
    if (fs.existsSync(SESSION_SECRET_FILE)) {
      const saved = fs.readFileSync(SESSION_SECRET_FILE, 'utf8').trim();
      if (saved.length >= 32) {
        return saved;
      }
    }
  } catch {
    // Regenerate below if unreadable
  }
  const generated = crypto.randomBytes(32).toString('hex');
  try {
    atomicWritePrivateFile(SESSION_SECRET_FILE, generated);
  } catch {
    // Fall back to process-local secret if filesystem is read-only
  }
  return generated;
}

// Persistent session signing secret so logins survive server restarts
const SESSION_SECRET = loadOrCreateSessionSecret();

interface StoredSessionRegistry {
  active: string[];
  revoked: string[];
}

function loadSessionRegistry(): { active: Set<string>; revoked: Set<string> } {
  try {
    if (!fs.existsSync(SESSIONS_FILE)) {
      return { active: new Set(), revoked: new Set() };
    }
    const parsed = JSON.parse(
      fs.readFileSync(SESSIONS_FILE, 'utf8'),
    ) as Partial<StoredSessionRegistry>;
    const active = Array.isArray(parsed.active)
      ? parsed.active.filter((x): x is string => typeof x === 'string')
      : [];
    const revoked = Array.isArray(parsed.revoked)
      ? parsed.revoked.filter((x): x is string => typeof x === 'string')
      : [];
    return { active: new Set(active), revoked: new Set(revoked) };
  } catch {
    return { active: new Set(), revoked: new Set() };
  }
}

const initialRegistry = loadSessionRegistry();
const activeSessions = initialRegistry.active;
const revokedSessions = initialRegistry.revoked;

function persistSessionRegistry(): void {
  const activeArr = Array.from(activeSessions).slice(-MAX_ACTIVE_SESSIONS);
  const revokedArr = Array.from(revokedSessions).slice(-MAX_REVOKED_SESSIONS);
  try {
    atomicWritePrivateFile(
      SESSIONS_FILE,
      JSON.stringify({ active: activeArr, revoked: revokedArr }),
    );
  } catch {
    // Best-effort persistence on read-only environments
  }
}

const VALID_CATEGORIES = new Set<ProjectCategory>([
  'Reels',
  'Websites',
  'Branding',
  'Advertisement',
  'Restaurant',
  'Product',
]);

const VALID_SERVICE_ICONS = new Set<ServiceItem['icon']>([
  'film',
  'globe',
  'sparkles',
  'megaphone',
  'palette',
  'camera',
]);

const UPLOAD_MIME_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/avif': '.avif',
  'image/gif': '.gif',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
};

const EXT_CONTENT_TYPE: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
};

function getConfiguredEnvPassword(): string {
  const val = process.env.ADMIN_PASSWORD;
  return typeof val === 'string' ? val.trim() : '';
}

function getConfiguredEnvSecurityAnswer(): string {
  const val = process.env.ADMIN_SECURITY_ANSWER;
  return typeof val === 'string' ? val.trim().toLowerCase() : '';
}

function getSecurityQuestionState(): { hasSecurityQuestion: boolean; securityQuestion?: string } {
  const envAnswer = getConfiguredEnvSecurityAnswer();
  const envQuestion = (process.env.ADMIN_SECURITY_QUESTION || '').trim();
  if (envAnswer.length > 0) {
    return {
      hasSecurityQuestion: true,
      securityQuestion: envQuestion || 'What is your name?',
    };
  }
  const stored = loadStoredAuth();
  if (stored?.securityQuestion && stored.securityAnswerHash && stored.securityAnswerSalt) {
    return {
      hasSecurityQuestion: true,
      securityQuestion: stored.securityQuestion,
    };
  }
  if (
    DEFAULT_AUTH_VERIFIER.securityQuestion &&
    DEFAULT_AUTH_VERIFIER.securityAnswerHash &&
    DEFAULT_AUTH_VERIFIER.securityAnswerSalt
  ) {
    return {
      hasSecurityQuestion: true,
      securityQuestion: DEFAULT_AUTH_VERIFIER.securityQuestion,
    };
  }
  return { hasSecurityQuestion: false };
}

function getAuthState(): {
  configured: boolean;
  source: 'env' | 'claimed' | 'none';
  hasSecurityQuestion: boolean;
  securityQuestion?: string;
} {
  const sec = getSecurityQuestionState();
  const stored = loadStoredAuth();
  if (stored?.passwordUpdatedByReset && stored.salt && stored.hash) {
    return { configured: true, source: 'claimed', ...sec };
  }
  if (getConfiguredEnvPassword().length > 0) {
    return { configured: true, source: 'env', ...sec };
  }
  if (stored?.salt && stored.hash) {
    return { configured: true, source: 'claimed', ...sec };
  }
  if (DEFAULT_AUTH_VERIFIER.salt && DEFAULT_AUTH_VERIFIER.hash) {
    return { configured: true, source: 'claimed', ...sec };
  }
  return { configured: false, source: 'none', ...sec };
}

function signSessionToken(): string {
  const jti = crypto.randomBytes(20).toString('hex');
  const iat = Date.now();
  const payload = Buffer.from(JSON.stringify({ jti, iat, persistent: true }), 'utf8').toString(
    'base64url',
  );
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  activeSessions.add(jti);
  persistSessionRegistry();
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string): { jti: string; iat: number } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      jti?: unknown;
      iat?: unknown;
      exp?: unknown;
      persistent?: unknown;
    };
    if (typeof parsed.jti !== 'string') {
      return null;
    }
    if (revokedSessions.has(parsed.jti)) {
      activeSessions.delete(parsed.jti);
      return null;
    }
    // Sessions stay valid forever until manual logout or password reset.
    // On single-process servers enforce the persisted active session registry.
    if (!isVercel && !activeSessions.has(parsed.jti)) {
      return null;
    }
    const iat = typeof parsed.iat === 'number' ? parsed.iat : 0;
    return { jti: parsed.jti, iat };
  } catch {
    return null;
  }
}

function createRateLimiter(maxHits: number, windowMs: number) {
  const buckets = new Map<string, { count: number; resetAt: number }>();
  return (req: Request, res: Response, next: NextFunction) => {
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (bucket.count >= maxHits) {
      res.status(429).json({ error: 'Too many requests. Please try again shortly.' });
      return;
    }
    bucket.count += 1;
    next();
  };
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const session = verifySessionToken(token);
  if (!session) {
    res.status(401).json({ error: 'Signed out or invalid session. Please sign in again.' });
    return;
  }
  next();
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidDateString(dateStr: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(dateStr);
}

function collectReferencedUploadUrls(data: StoredCmsData): Set<string> {
  const refs = new Set<string>();
  const add = (url?: string) => {
    if (url && url.startsWith('/api/uploads/')) {
      refs.add(url);
    }
  };
  add(data.hero.heroImage);
  for (const t of data.testimonials) {
    add(t.avatarUrl);
  }
  for (const p of data.projects) {
    add(p.thumbnailUrl);
    add(p.videoUrl);
    for (const m of p.mediaUrls) {
      add(m);
    }
  }
  return refs;
}

function deleteUnreferencedUploads(candidateUrls: Array<string | undefined>, data: StoredCmsData): void {
  const activeRefs = collectReferencedUploadUrls(data);
  const checked = new Set<string>();
  for (const url of candidateUrls) {
    if (!url || !url.startsWith('/api/uploads/') || checked.has(url) || activeRefs.has(url)) {
      continue;
    }
    checked.add(url);
    const filename = url.slice('/api/uploads/'.length);
    const safePath = resolveSafeUploadPath(filename);
    if (!safePath) continue;
    try {
      if (fs.existsSync(safePath)) {
        fs.unlinkSync(safePath);
      }
    } catch {
      // Ignore cleanup errors for missing or already-removed files
    }
  }
}

export function createApiApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Security headers compatible with iframe preview and Vercel
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Raw binary upload handler MUST come before express.json()
  app.post(
    '/api/admin/upload',
    requireAdmin,
    express.raw({
      type: Object.keys(UPLOAD_MIME_EXT),
      limit: '50mb',
    }),
    (req: Request, res: Response) => {
      const contentTypeRaw = (req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
      const ext = UPLOAD_MIME_EXT[contentTypeRaw];
      if (!ext) {
        res.status(400).json({ error: 'Unsupported media type. Upload JPG, PNG, WebP, GIF, MP4, WebM, or MOV.' });
        return;
      }
      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        res.status(400).json({ error: 'Empty file payload.' });
        return;
      }
      const isImage = contentTypeRaw.startsWith('image/');
      const maxSize = isImage ? 12 * 1024 * 1024 : 50 * 1024 * 1024;
      if (req.body.length > maxSize) {
        res.status(413).json({
          error: isImage
            ? 'Image exceeds 12 MB limit.'
            : 'Video exceeds 50 MB limit.',
        });
        return;
      }

      const filename = `${Date.now()}-${crypto.randomUUID()}${ext}`;
      const targetPath = resolveSafeUploadPath(filename);
      if (!targetPath) {
        res.status(400).json({ error: 'Invalid target filename.' });
        return;
      }
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
      fs.writeFileSync(targetPath, req.body);

      res.status(201).json({
        url: `/api/uploads/${filename}`,
        filename,
        mimeType: contentTypeRaw,
        kind: isImage ? 'image' : 'video',
        size: req.body.length,
      });
    },
  );

  // Serve uploaded files safely with Range support for video streaming
  app.get('/api/uploads/:filename', (req: Request, res: Response) => {
    const targetPath = resolveSafeUploadPath(req.params.filename || '');
    if (!targetPath || !fs.existsSync(targetPath)) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }
    const stat = fs.statSync(targetPath);
    if (!stat.isFile()) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }
    const ext = path.extname(targetPath).toLowerCase();
    const contentType = EXT_CONTENT_TYPE[ext] || 'application/octet-stream';
    res.setHeader('Content-Type', contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Accept-Ranges', 'bytes');

    const range = req.headers.range;
    if (range && contentType.startsWith('video/')) {
      const match = /bytes=(\d*)-(\d*)/.exec(range);
      if (match) {
        const start = match[1] ? Number.parseInt(match[1], 10) : 0;
        const end = match[2] ? Number.parseInt(match[2], 10) : stat.size - 1;
        if (start >= 0 && end < stat.size && start <= end) {
          res.status(206);
          res.setHeader('Content-Range', `bytes ${start}-${end}/${stat.size}`);
          res.setHeader('Content-Length', String(end - start + 1));
          fs.createReadStream(targetPath, { start, end }).pipe(res);
          return;
        }
      }
    }
    res.setHeader('Content-Length', String(stat.size));
    fs.createReadStream(targetPath).pipe(res);
  });

  app.use(express.json({ limit: '6mb' }));

  const loginLimiter = createRateLimiter(12, 15 * 60 * 1000);
  const setupLimiter = createRateLimiter(8, 15 * 60 * 1000);
  const resetLimiter = createRateLimiter(6, 15 * 60 * 1000);
  const inquiryLimiter = createRateLimiter(10, 10 * 60 * 1000);
  const visitLimiter = createRateLimiter(30, 60 * 1000);

  // --- Public API ---

  app.get('/api/site', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const data = loadCmsData();
    res.json(toPublicSiteData(data));
  });

  app.post('/api/visits', visitLimiter, (_req: Request, res: Response) => {
    const data = loadCmsData();
    const key = getMonthKey();
    data.monthlyVisitors[key] = (data.monthlyVisitors[key] ?? 0) + 1;
    saveCmsData(data);
    res.json({ ok: true });
  });

  app.post('/api/inquiries', inquiryLimiter, (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const name = sanitizeText(body.name, 100);
    const phone = sanitizeText(body.phone, 32);
    const email = sanitizeText(body.email, 160);
    const businessName = sanitizeText(body.businessName, 120);
    const service = sanitizeText(body.service, 100);
    const budget = sanitizeText(body.budget, 60);
    const message = sanitizeText(body.message, 2000);

    if (!name || !phone || !email || !service || !message) {
      res.status(400).json({ error: 'Please complete all required fields.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (phone.replace(/\D/g, '').length < 7) {
      res.status(400).json({ error: 'Please enter a valid phone number.' });
      return;
    }

    const data = loadCmsData();
    const newInquiry: InquiryItem = {
      id: `inq-${crypto.randomUUID().slice(0, 8)}`,
      name,
      phone,
      email,
      businessName: businessName || undefined,
      service,
      budget: budget || undefined,
      message,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    data.inquiries.unshift(newInquiry);
    saveCmsData(data);

    const businessSuffix = newInquiry.businessName ? ` (${newInquiry.businessName})` : '';
    void sendPushNotification({
      title: 'New Order — Instant Cuts',
      body: `${newInquiry.name}${businessSuffix} ordered ${newInquiry.service} • ${newInquiry.phone}`,
      url: '/admin?tab=inquiries',
      tag: newInquiry.id,
      timestamp: Date.now(),
    }).catch(() => {});

    res.status(201).json({ ok: true, id: newInquiry.id });
  });

  // --- Admin Auth ---

  app.get('/api/admin/status', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(getAuthState());
  });

  app.post('/api/admin/setup', setupLimiter, (req: Request, res: Response) => {
    const authState = getAuthState();
    if (authState.configured) {
      res.status(409).json({
        error: 'Admin password is already configured. Please sign in instead.',
      });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const password = typeof body.password === 'string' ? body.password : '';
    const confirmPassword = typeof body.confirmPassword === 'string' ? body.confirmPassword : '';
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
      return;
    }
    if (password !== confirmPassword) {
      res.status(400).json({ error: 'Passwords do not match.' });
      return;
    }
    saveStoredAuth(password);
    const token = signSessionToken();
    res.status(201).json({ token, source: 'claimed' });
  });

  app.post('/api/admin/login', loginLimiter, (req: Request, res: Response) => {
    const authState = getAuthState();
    if (!authState.configured) {
      res.status(409).json({ error: 'Admin password has not been configured yet.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const password = typeof body.password === 'string' ? body.password : '';
    if (!password) {
      res.status(400).json({ error: 'Password is required.' });
      return;
    }

    let ok = false;
    const stored = loadStoredAuth();
    const envPass = getConfiguredEnvPassword();
    if (stored?.passwordUpdatedByReset && stored.salt && stored.hash) {
      ok = verifyScryptPassword(password, stored);
    } else if (envPass.length > 0) {
      ok = verifyEnvPassword(password, envPass);
    } else if (stored?.salt && stored.hash) {
      ok = verifyScryptPassword(password, stored);
    } else {
      ok = verifyScryptPassword(password, DEFAULT_AUTH_VERIFIER);
    }

    if (!ok) {
      res.status(401).json({ error: 'Incorrect password.' });
      return;
    }
    const token = signSessionToken();
    res.json({ token, source: authState.source });
  });

  app.post('/api/admin/forgot-password', resetLimiter, (req: Request, res: Response) => {
    const sec = getSecurityQuestionState();
    if (!sec.hasSecurityQuestion) {
      res.status(404).json({ error: 'Password recovery question is not configured.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const answer = typeof body.securityAnswer === 'string' ? body.securityAnswer.trim() : '';
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
    const confirmPassword = typeof body.confirmPassword === 'string' ? body.confirmPassword : '';

    if (!answer) {
      res.status(400).json({ error: 'Please answer the security question.' });
      return;
    }

    let answerOk = false;
    const envAnswer = getConfiguredEnvSecurityAnswer();
    if (envAnswer.length > 0) {
      answerOk = verifyEnvPassword(answer.toLowerCase(), envAnswer);
    } else {
      const stored = loadStoredAuth();
      if (stored?.securityAnswerSalt && stored.securityAnswerHash) {
        answerOk = verifySecurityAnswer(answer, stored);
      } else {
        answerOk = verifySecurityAnswer(answer, DEFAULT_AUTH_VERIFIER);
      }
    }

    if (!answerOk) {
      res.status(401).json({ error: 'Incorrect answer to the security question.' });
      return;
    }

    if (newPassword.length < 6 || newPassword.length > 128) {
      res.status(400).json({ error: 'New password must be between 6 and 128 characters.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      res.status(400).json({ error: 'New passwords do not match.' });
      return;
    }

    saveStoredAuth(newPassword, { updatedByReset: true });
    // Revoke all previously issued sessions; require fresh sign-in with the new password
    for (const jti of activeSessions) {
      revokedSessions.add(jti);
    }
    activeSessions.clear();
    persistSessionRegistry();

    res.json({ ok: true, message: 'Password reset successfully. Please sign in with your new password.' });
  });

  app.post('/api/admin/logout', requireAdmin, (req: Request, res: Response) => {
    const token = (req.headers.authorization || '').slice('Bearer '.length).trim();
    const session = verifySessionToken(token);
    if (session) {
      activeSessions.delete(session.jti);
      revokedSessions.add(session.jti);
      persistSessionRegistry();
    }
    res.json({ ok: true });
  });

  // --- Protected Admin Dashboard Data ---

  app.get('/api/admin/dashboard', requireAdmin, (_req: Request, res: Response) => {
    const data = loadCmsData();
    res.json({
      site: toPublicSiteData(data),
      inquiries: data.inquiries,
      analytics: computeAnalytics(data),
      authSource: getAuthState().source,
    });
  });

  // --- Protected Admin Notifications & Web Push ---

  app.get('/api/admin/notifications/config', requireAdmin, (_req: Request, res: Response) => {
    res.json(getPublicPushConfig());
  });

  app.get('/api/admin/notifications/summary', requireAdmin, (_req: Request, res: Response) => {
    const data = loadCmsData();
    const pendingCount = data.inquiries.filter((i) => i.status === 'pending').length;
    const latest = data.inquiries[0] ?? null;
    res.json({
      totalCount: data.inquiries.length,
      pendingCount,
      latestId: latest?.id ?? null,
      latestCreatedAt: latest?.createdAt ?? null,
      latestInquiry: latest
        ? {
            id: latest.id,
            name: latest.name,
            businessName: latest.businessName,
            service: latest.service,
            createdAt: latest.createdAt,
            status: latest.status,
          }
        : null,
    });
  });

  app.post('/api/admin/notifications/subscribe', requireAdmin, (req: Request, res: Response) => {
    const body = req.body as { subscription?: unknown };
    const result = savePushSubscription(
      body?.subscription ?? req.body,
      typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : '',
    );
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json({ ok: true, subscribedCount: result.subscribedCount });
  });

  app.post('/api/admin/notifications/unsubscribe', requireAdmin, (req: Request, res: Response) => {
    const body = req.body as { endpoint?: unknown };
    const result = removePushSubscription(body?.endpoint);
    res.json({ ok: true, subscribedCount: result.subscribedCount });
  });

  app.post('/api/admin/notifications/test', requireAdmin, async (_req: Request, res: Response) => {
    try {
      const outcome = await sendPushNotification({
        title: 'Instant Cuts Alerts Active',
        body: 'You will receive notifications here whenever a customer sends a request.',
        url: '/admin?tab=inquiries',
        tag: `ic-test-${Date.now()}`,
        timestamp: Date.now(),
      });
      res.json({ ok: true, ...outcome });
    } catch {
      res.status(500).json({ error: 'Could not send test notification.' });
    }
  });

  // --- Projects CRUD ---

  app.post('/api/admin/projects', requireAdmin, (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const name = sanitizeText(body.name, 120);
    const description = sanitizeText(body.description, 800);
    const clientName = sanitizeText(body.clientName, 100);
    const categoryRaw = sanitizeText(body.category, 40) as ProjectCategory;
    const category: ProjectCategory = VALID_CATEGORIES.has(categoryRaw) ? categoryRaw : 'Reels';
    const dateRaw = sanitizeText(body.date, 20);
    const date = isValidDateString(dateRaw) ? dateRaw : new Date().toISOString().slice(0, 10);
    const thumbnailUrl = sanitizeSafeUrl(body.thumbnailUrl);
    const rawMedia = Array.isArray(body.mediaUrls) ? body.mediaUrls : [];
    const mediaUrls = rawMedia
      .map((u) => sanitizeSafeUrl(u))
      .filter(Boolean)
      .slice(0, 12);
    const videoUrl = sanitizeSafeUrl(body.videoUrl);
    const websiteUrl = sanitizeSafeUrl(body.websiteUrl, false);
    const reelUrl = sanitizeSafeUrl(body.reelUrl, false);
    const featured = Boolean(body.featured);

    if (!name || !description) {
      res.status(400).json({ error: 'Project name and description are required.' });
      return;
    }

    const finalThumb = thumbnailUrl || mediaUrls[0] || '';
    const finalMedia = mediaUrls.length > 0 ? mediaUrls : finalThumb ? [finalThumb] : [];

    const data = loadCmsData();
    const project: ProjectItem = {
      id: `proj-${crypto.randomUUID().slice(0, 8)}`,
      name,
      description,
      clientName: clientName || undefined,
      category,
      date,
      thumbnailUrl: finalThumb,
      mediaUrls: finalMedia,
      videoUrl: videoUrl || undefined,
      websiteUrl: websiteUrl || undefined,
      reelUrl: reelUrl || undefined,
      featured,
      createdAt: new Date().toISOString(),
    };
    data.projects.unshift(project);
    saveCmsData(data);
    res.status(201).json({ project, site: toPublicSiteData(data) });
  });

  app.put('/api/admin/projects/:id', requireAdmin, (req: Request, res: Response) => {
    const id = req.params.id;
    const data = loadCmsData();
    const idx = data.projects.findIndex((p) => p.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    const existing = data.projects[idx];
    const body = req.body as Record<string, unknown>;
    const name = sanitizeText(body.name, 120) || existing.name;
    const description = sanitizeText(body.description, 800) || existing.description;
    const clientName =
      body.clientName !== undefined ? sanitizeText(body.clientName, 100) : existing.clientName || '';
    const categoryRaw = sanitizeText(body.category, 40) as ProjectCategory;
    const category = VALID_CATEGORIES.has(categoryRaw) ? categoryRaw : existing.category;
    const dateRaw = sanitizeText(body.date, 20);
    const date = isValidDateString(dateRaw) ? dateRaw : existing.date;
    const thumbnailUrl =
      body.thumbnailUrl !== undefined
        ? sanitizeSafeUrl(body.thumbnailUrl)
        : existing.thumbnailUrl;
    const mediaUrls = Array.isArray(body.mediaUrls)
      ? body.mediaUrls.map((u) => sanitizeSafeUrl(u)).filter(Boolean).slice(0, 12)
      : existing.mediaUrls;
    const videoUrl =
      body.videoUrl !== undefined ? sanitizeSafeUrl(body.videoUrl) : existing.videoUrl || '';
    const websiteUrl =
      body.websiteUrl !== undefined
        ? sanitizeSafeUrl(body.websiteUrl, false)
        : existing.websiteUrl || '';
    const reelUrl =
      body.reelUrl !== undefined ? sanitizeSafeUrl(body.reelUrl, false) : existing.reelUrl || '';
    const featured = body.featured !== undefined ? Boolean(body.featured) : existing.featured;

    const updated: ProjectItem = {
      ...existing,
      name,
      description,
      clientName: clientName || undefined,
      category,
      date,
      thumbnailUrl: thumbnailUrl || mediaUrls[0] || '',
      mediaUrls: mediaUrls.length > 0 ? mediaUrls : thumbnailUrl ? [thumbnailUrl] : [],
      videoUrl: videoUrl || undefined,
      websiteUrl: websiteUrl || undefined,
      reelUrl: reelUrl || undefined,
      featured,
    };
    const previousUploads = [existing.thumbnailUrl, existing.videoUrl, ...existing.mediaUrls];
    data.projects[idx] = updated;
    saveCmsData(data);
    deleteUnreferencedUploads(previousUploads, data);
    res.json({ project: updated, site: toPublicSiteData(data) });
  });

  app.delete('/api/admin/projects/:id', requireAdmin, (req: Request, res: Response) => {
    const data = loadCmsData();
    const target = data.projects.find((p) => p.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    const previousUploads = [target.thumbnailUrl, target.videoUrl, ...target.mediaUrls];
    data.projects = data.projects.filter((p) => p.id !== req.params.id);
    saveCmsData(data);
    deleteUnreferencedUploads(previousUploads, data);
    res.json({ ok: true, site: toPublicSiteData(data) });
  });

  // --- Services CRUD ---

  app.post('/api/admin/services', requireAdmin, (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const title = sanitizeText(body.title, 100);
    const summary = sanitizeText(body.summary, 400);
    if (!title || !summary) {
      res.status(400).json({ error: 'Service title and summary are required.' });
      return;
    }
    const iconRaw = sanitizeText(body.icon, 30) as ServiceItem['icon'];
    const data = loadCmsData();
    const service: ServiceItem = {
      id: `srv-${crypto.randomUUID().slice(0, 8)}`,
      order: Number(body.order) || data.services.length + 1,
      title,
      summary,
      idealFor: sanitizeStringArray(body.idealFor, 12, 48),
      features: sanitizeStringArray(body.features, 14, 80),
      icon: VALID_SERVICE_ICONS.has(iconRaw) ? iconRaw : 'film',
    };
    data.services.push(service);
    saveCmsData(data);
    res.status(201).json({ service, site: toPublicSiteData(data) });
  });

  app.put('/api/admin/services/:id', requireAdmin, (req: Request, res: Response) => {
    const data = loadCmsData();
    const idx = data.services.findIndex((s) => s.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Service not found.' });
      return;
    }
    const existing = data.services[idx];
    const body = req.body as Record<string, unknown>;
    const iconRaw = sanitizeText(body.icon, 30) as ServiceItem['icon'];
    data.services[idx] = {
      ...existing,
      order: Number(body.order) || existing.order,
      title: sanitizeText(body.title, 100) || existing.title,
      summary: sanitizeText(body.summary, 400) || existing.summary,
      idealFor: Array.isArray(body.idealFor)
        ? sanitizeStringArray(body.idealFor, 12, 48)
        : existing.idealFor,
      features: Array.isArray(body.features)
        ? sanitizeStringArray(body.features, 14, 80)
        : existing.features,
      icon: VALID_SERVICE_ICONS.has(iconRaw) ? iconRaw : existing.icon,
    };
    saveCmsData(data);
    res.json({ service: data.services[idx], site: toPublicSiteData(data) });
  });

  app.delete('/api/admin/services/:id', requireAdmin, (req: Request, res: Response) => {
    const data = loadCmsData();
    const before = data.services.length;
    data.services = data.services.filter((s) => s.id !== req.params.id);
    if (data.services.length === before) {
      res.status(404).json({ error: 'Service not found.' });
      return;
    }
    saveCmsData(data);
    res.json({ ok: true, site: toPublicSiteData(data) });
  });

  // --- Pricing CRUD ---

  app.post('/api/admin/pricing', requireAdmin, (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const name = sanitizeText(body.name, 80);
    const price = Number(body.price);
    if (!name || !Number.isFinite(price) || price < 0 || price > 10_000_000) {
      res.status(400).json({ error: 'Valid plan name and price are required.' });
      return;
    }
    const plan: PricingPlan = {
      id: `plan-${crypto.randomUUID().slice(0, 8)}`,
      name,
      price: Math.round(price),
      currency: sanitizeText(body.currency, 6) || '₹',
      unitLabel: sanitizeText(body.unitLabel, 40) || 'one-time',
      description: sanitizeText(body.description, 260),
      features: sanitizeStringArray(body.features, 12, 90),
      ctaLabel: sanitizeText(body.ctaLabel, 40) || 'Choose Plan',
      featured: Boolean(body.featured),
    };
    const data = loadCmsData();
    data.pricing.push(plan);
    saveCmsData(data);
    res.status(201).json({ plan, site: toPublicSiteData(data) });
  });

  app.put('/api/admin/pricing/:id', requireAdmin, (req: Request, res: Response) => {
    const data = loadCmsData();
    const idx = data.pricing.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Pricing plan not found.' });
      return;
    }
    const existing = data.pricing[idx];
    const body = req.body as Record<string, unknown>;
    const priceCandidate = Number(body.price);
    data.pricing[idx] = {
      ...existing,
      name: sanitizeText(body.name, 80) || existing.name,
      price:
        Number.isFinite(priceCandidate) && priceCandidate >= 0 && priceCandidate <= 10_000_000
          ? Math.round(priceCandidate)
          : existing.price,
      currency: sanitizeText(body.currency, 6) || existing.currency,
      unitLabel: sanitizeText(body.unitLabel, 40) || existing.unitLabel,
      description:
        body.description !== undefined ? sanitizeText(body.description, 260) : existing.description,
      features: Array.isArray(body.features)
        ? sanitizeStringArray(body.features, 12, 90)
        : existing.features,
      ctaLabel: sanitizeText(body.ctaLabel, 40) || existing.ctaLabel,
      featured: body.featured !== undefined ? Boolean(body.featured) : existing.featured,
    };
    saveCmsData(data);
    res.json({ plan: data.pricing[idx], site: toPublicSiteData(data) });
  });

  app.delete('/api/admin/pricing/:id', requireAdmin, (req: Request, res: Response) => {
    const data = loadCmsData();
    const before = data.pricing.length;
    data.pricing = data.pricing.filter((p) => p.id !== req.params.id);
    if (data.pricing.length === before) {
      res.status(404).json({ error: 'Pricing plan not found.' });
      return;
    }
    saveCmsData(data);
    res.json({ ok: true, site: toPublicSiteData(data) });
  });

  // --- Testimonials CRUD ---

  app.post('/api/admin/testimonials', requireAdmin, (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const name = sanitizeText(body.name, 80);
    const quote = sanitizeText(body.quote, 500);
    if (!name || !quote) {
      res.status(400).json({ error: 'Client name and quote are required.' });
      return;
    }
    const ratingNum = Number(body.rating);
    const testimonial: TestimonialItem = {
      id: `test-${crypto.randomUUID().slice(0, 8)}`,
      name,
      role: sanitizeText(body.role, 60) || 'Client',
      business: sanitizeText(body.business, 80),
      quote,
      rating: Number.isFinite(ratingNum) ? Math.min(5, Math.max(1, Math.round(ratingNum))) : 5,
      avatarUrl: sanitizeSafeUrl(body.avatarUrl) || undefined,
    };
    const data = loadCmsData();
    data.testimonials.unshift(testimonial);
    saveCmsData(data);
    res.status(201).json({ testimonial, site: toPublicSiteData(data) });
  });

  app.put('/api/admin/testimonials/:id', requireAdmin, (req: Request, res: Response) => {
    const data = loadCmsData();
    const idx = data.testimonials.findIndex((t) => t.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Testimonial not found.' });
      return;
    }
    const existing = data.testimonials[idx];
    const body = req.body as Record<string, unknown>;
    const ratingNum = Number(body.rating);
    data.testimonials[idx] = {
      ...existing,
      name: sanitizeText(body.name, 80) || existing.name,
      role: sanitizeText(body.role, 60) || existing.role,
      business:
        body.business !== undefined ? sanitizeText(body.business, 80) : existing.business,
      quote: sanitizeText(body.quote, 500) || existing.quote,
      rating: Number.isFinite(ratingNum)
        ? Math.min(5, Math.max(1, Math.round(ratingNum)))
        : existing.rating,
      avatarUrl:
        body.avatarUrl !== undefined
          ? sanitizeSafeUrl(body.avatarUrl) || undefined
          : existing.avatarUrl,
    };
    saveCmsData(data);
    res.json({ testimonial: data.testimonials[idx], site: toPublicSiteData(data) });
  });

  app.delete('/api/admin/testimonials/:id', requireAdmin, (req: Request, res: Response) => {
    const data = loadCmsData();
    const before = data.testimonials.length;
    data.testimonials = data.testimonials.filter((t) => t.id !== req.params.id);
    if (data.testimonials.length === before) {
      res.status(404).json({ error: 'Testimonial not found.' });
      return;
    }
    saveCmsData(data);
    res.json({ ok: true, site: toPublicSiteData(data) });
  });

  // --- Homepage Hero & Contact Settings ---

  app.put('/api/admin/hero', requireAdmin, (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const data = loadCmsData();
    const stats = Array.isArray(body.stats)
      ? body.stats
          .slice(0, 4)
          .map((item) => {
            const rec = item as Record<string, unknown>;
            return {
              value: sanitizeText(rec.value, 24),
              label: sanitizeText(rec.label, 40),
            };
          })
          .filter((s) => s.value && s.label)
      : data.hero.stats;

    data.hero = {
      kicker: sanitizeText(body.kicker, 80) || data.hero.kicker,
      headline: sanitizeText(body.headline, 140) || data.hero.headline,
      subheading: sanitizeText(body.subheading, 280) || data.hero.subheading,
      heroImage: sanitizeSafeUrl(body.heroImage) || data.hero.heroImage,
      stats: stats.length > 0 ? stats : data.hero.stats,
    };
    saveCmsData(data);
    res.json({ hero: data.hero, site: toPublicSiteData(data) });
  });

  app.put('/api/admin/contact', requireAdmin, (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const data = loadCmsData();
    data.contact = {
      phone: sanitizeText(body.phone, 40) || data.contact.phone,
      whatsapp: sanitizeText(body.whatsapp, 24).replace(/\D/g, '') || data.contact.whatsapp,
      email: sanitizeText(body.email, 160) || data.contact.email,
      instagramHandle: sanitizeText(body.instagramHandle, 60) || data.contact.instagramHandle,
      instagramUrl: sanitizeSafeUrl(body.instagramUrl, false) || data.contact.instagramUrl,
      address: sanitizeText(body.address, 200) || data.contact.address,
      city: sanitizeText(body.city, 120) || data.contact.city,
      mapUrl:
        body.mapUrl !== undefined
          ? sanitizeSafeUrl(body.mapUrl, false)
          : data.contact.mapUrl,
      mapEmbedUrl:
        body.mapEmbedUrl !== undefined
          ? sanitizeSafeUrl(body.mapEmbedUrl, false)
          : data.contact.mapEmbedUrl,
      hours: sanitizeText(body.hours, 120) || data.contact.hours,
    };
    saveCmsData(data);
    res.json({ contact: data.contact, site: toPublicSiteData(data) });
  });

  // --- Inquiries Management ---

  app.put('/api/admin/inquiries/:id', requireAdmin, (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const status = body.status === 'completed' ? 'completed' : 'pending';
    const data = loadCmsData();
    const idx = data.inquiries.findIndex((i) => i.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Inquiry not found.' });
      return;
    }
    data.inquiries[idx] = { ...data.inquiries[idx], status };
    saveCmsData(data);
    res.json({
      inquiry: data.inquiries[idx],
      inquiries: data.inquiries,
      analytics: computeAnalytics(data),
    });
  });

  app.delete('/api/admin/inquiries/:id', requireAdmin, (req: Request, res: Response) => {
    const data = loadCmsData();
    const before = data.inquiries.length;
    data.inquiries = data.inquiries.filter((i) => i.id !== req.params.id);
    if (data.inquiries.length === before) {
      res.status(404).json({ error: 'Inquiry not found.' });
      return;
    }
    saveCmsData(data);
    res.json({ ok: true, inquiries: data.inquiries, analytics: computeAnalytics(data) });
  });

  // JSON parse / payload error handler
  app.use((err: Error & { status?: number; type?: string }, _req: Request, res: Response, next: NextFunction) => {
    if (err?.type === 'entity.too.large') {
      res.status(413).json({ error: 'Uploaded payload is too large.' });
      return;
    }
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ error: 'Malformed JSON request.' });
      return;
    }
    next(err);
  });

  return app;
}
