import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import * as webPush from 'web-push';
import { DATA_DIR } from './store.ts';

const VAPID_FILE = path.resolve(DATA_DIR, 'vapid.json');
const SUBSCRIPTIONS_FILE = path.resolve(DATA_DIR, 'push-subscriptions.json');
const MAX_SUBSCRIPTIONS = 25;

interface StoredVapidKeys {
  publicKey: string;
  privateKey: string;
  subject: string;
  createdAt: string;
}

export interface StoredPushSubscription {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  userAgent?: string;
  createdAt: string;
}

export interface PushNotificationPayload {
  title: string;
  body: string;
  url: string;
  tag: string;
  timestamp?: number;
}

const ALLOWED_PUSH_HOST_SUFFIXES = [
  '.googleapis.com',
  '.push.services.mozilla.com',
  '.mozilla.com',
  '.push.apple.com',
  '.notify.windows.com',
  '.push.samsungosp.com',
  '.opera.com',
];

let vapidInitialized = false;
let cachedPublicKey = '';

function atomicWriteJson(filePath: string, data: unknown): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function getOrCreateVapidKeys(): StoredVapidKeys {
  const envPublic = (process.env.VAPID_PUBLIC_KEY || '').trim();
  const envPrivate = (process.env.VAPID_PRIVATE_KEY || '').trim();
  const envSubject = (process.env.VAPID_SUBJECT || '').trim();
  const defaultSubject =
    envSubject && (envSubject.startsWith('mailto:') || envSubject.startsWith('https://'))
      ? envSubject
      : 'mailto:heychaitanya1@gmail.com';

  if (envPublic && envPrivate) {
    return {
      publicKey: envPublic,
      privateKey: envPrivate,
      subject: defaultSubject,
      createdAt: new Date().toISOString(),
    };
  }

  if (fs.existsSync(VAPID_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(VAPID_FILE, 'utf8')) as Partial<StoredVapidKeys>;
      if (
        typeof parsed.publicKey === 'string' &&
        parsed.publicKey.length > 20 &&
        typeof parsed.privateKey === 'string' &&
        parsed.privateKey.length > 20
      ) {
        return {
          publicKey: parsed.publicKey,
          privateKey: parsed.privateKey,
          subject:
            typeof parsed.subject === 'string' && parsed.subject.length > 0
              ? parsed.subject
              : defaultSubject,
          createdAt:
            typeof parsed.createdAt === 'string' ? parsed.createdAt : new Date().toISOString(),
        };
      }
    } catch {
      // Regenerate below if file is unreadable
    }
  }

  const generated = webPush.generateVAPIDKeys();
  const record: StoredVapidKeys = {
    publicKey: generated.publicKey,
    privateKey: generated.privateKey,
    subject: defaultSubject,
    createdAt: new Date().toISOString(),
  };
  atomicWriteJson(VAPID_FILE, record);
  return record;
}

function ensureVapidConfigured(): string {
  if (vapidInitialized && cachedPublicKey) {
    return cachedPublicKey;
  }
  const keys = getOrCreateVapidKeys();
  webPush.setVapidDetails(keys.subject, keys.publicKey, keys.privateKey);
  cachedPublicKey = keys.publicKey;
  vapidInitialized = true;
  return cachedPublicKey;
}

function loadSubscriptions(): StoredPushSubscription[] {
  if (!fs.existsSync(SUBSCRIPTIONS_FILE)) {
    return [];
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(SUBSCRIPTIONS_FILE, 'utf8')) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is StoredPushSubscription => {
      if (!item || typeof item !== 'object') return false;
      const rec = item as Partial<StoredPushSubscription>;
      return (
        typeof rec.endpoint === 'string' &&
        isAllowedPushEndpoint(rec.endpoint) &&
        Boolean(rec.keys) &&
        typeof rec.keys?.p256dh === 'string' &&
        typeof rec.keys?.auth === 'string'
      );
    });
  } catch {
    return [];
  }
}

function saveSubscriptions(list: StoredPushSubscription[]): void {
  atomicWriteJson(SUBSCRIPTIONS_FILE, list.slice(-MAX_SUBSCRIPTIONS));
}

export function isAllowedPushEndpoint(endpoint: string): boolean {
  if (typeof endpoint !== 'string' || endpoint.length === 0 || endpoint.length > 2048) {
    return false;
  }
  let parsed: URL;
  try {
    parsed = new URL(endpoint);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') {
    return false;
  }
  const host = parsed.hostname.toLowerCase();
  if (!host || host === 'localhost' || net.isIP(host) !== 0) {
    return false;
  }
  return ALLOWED_PUSH_HOST_SUFFIXES.some(
    (suffix) => host === suffix.slice(1) || host.endsWith(suffix),
  );
}

export function getPublicPushConfig(): { publicKey: string; subscribedCount: number } {
  const publicKey = ensureVapidConfigured();
  const subs = loadSubscriptions();
  return { publicKey, subscribedCount: subs.length };
}

export function savePushSubscription(
  raw: unknown,
  userAgent = '',
): { ok: true; subscribedCount: number } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Invalid push subscription payload.' };
  }
  const body = raw as {
    endpoint?: unknown;
    keys?: { p256dh?: unknown; auth?: unknown };
  };
  const endpoint = typeof body.endpoint === 'string' ? body.endpoint.trim() : '';
  const p256dh = typeof body.keys?.p256dh === 'string' ? body.keys.p256dh.trim() : '';
  const auth = typeof body.keys?.auth === 'string' ? body.keys.auth.trim() : '';

  if (!isAllowedPushEndpoint(endpoint)) {
    return { ok: false, error: 'Unsupported or invalid push notification endpoint.' };
  }
  if (p256dh.length < 16 || p256dh.length > 512 || auth.length < 8 || auth.length > 256) {
    return { ok: false, error: 'Invalid push encryption keys.' };
  }

  ensureVapidConfigured();
  const subs = loadSubscriptions().filter((s) => s.endpoint !== endpoint);
  subs.push({
    endpoint,
    keys: { p256dh, auth },
    userAgent: userAgent.slice(0, 180) || undefined,
    createdAt: new Date().toISOString(),
  });
  saveSubscriptions(subs);
  return { ok: true, subscribedCount: Math.min(subs.length, MAX_SUBSCRIPTIONS) };
}

export function removePushSubscription(endpoint: unknown): { subscribedCount: number } {
  const clean = typeof endpoint === 'string' ? endpoint.trim() : '';
  const subs = loadSubscriptions();
  const next = clean ? subs.filter((s) => s.endpoint !== clean) : subs;
  if (next.length !== subs.length) {
    saveSubscriptions(next);
  }
  return { subscribedCount: next.length };
}

export async function sendPushNotification(
  payload: PushNotificationPayload,
): Promise<{ sent: number; failed: number; pruned: number }> {
  ensureVapidConfigured();
  const subs = loadSubscriptions();
  if (subs.length === 0) {
    return { sent: 0, failed: 0, pruned: 0 };
  }

  const serialized = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url.startsWith('/') ? payload.url : '/admin?tab=inquiries',
    tag: payload.tag,
    timestamp: payload.timestamp ?? Date.now(),
  });

  let sent = 0;
  let failed = 0;
  const expiredEndpoints = new Set<string>();

  await Promise.all(
    subs.map(async (sub) => {
      try {
        await webPush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth },
          },
          serialized,
          { TTL: 60 * 60 * 24, urgency: 'high' },
        );
        sent += 1;
      } catch (err) {
        const statusCode = (err as { statusCode?: number })?.statusCode;
        if (statusCode === 404 || statusCode === 410) {
          expiredEndpoints.add(sub.endpoint);
        } else {
          failed += 1;
        }
      }
    }),
  );

  if (expiredEndpoints.size > 0) {
    const remaining = subs.filter((s) => !expiredEndpoints.has(s.endpoint));
    saveSubscriptions(remaining);
  }

  return { sent, failed, pruned: expiredEndpoints.size };
}
