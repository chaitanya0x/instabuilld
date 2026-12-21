import { useCallback, useEffect, useState } from 'react';
import { Bell, BellOff, BellRing, Send, Volume2, VolumeX } from 'lucide-react';

interface AdminNotificationsPanelProps {
  token: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onNotify: (text: string, isError?: boolean) => void;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function AdminNotificationsPanel({
  token,
  soundEnabled,
  onToggleSound,
  onNotify,
}: AdminNotificationsPanelProps) {
  const isSupported =
    typeof window !== 'undefined' && 'Notification' in window;
  const pushSupported =
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window;

  const [permission, setPermission] = useState<NotificationPermission>(() =>
    isSupported ? Notification.permission : 'denied',
  );
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [subscribedCount, setSubscribedCount] = useState(0);
  const [busy, setBusy] = useState(false);

  const syncStatus = useCallback(async () => {
    if (isSupported) {
      setPermission(Notification.permission);
    }
    try {
      const res = await fetch('/api/admin/notifications/config', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const json = (await res.json()) as { subscribedCount?: number };
        setSubscribedCount(json.subscribedCount ?? 0);
      }
    } catch {
      // Ignore transient network check errors
    }

    if (pushSupported) {
      try {
        const reg = await navigator.serviceWorker.ready;
        const existing = await reg.pushManager.getSubscription();
        setIsSubscribed(Boolean(existing));
      } catch {
        setIsSubscribed(false);
      }
    }
  }, [isSupported, pushSupported, token]);

  useEffect(() => {
    void syncStatus();
  }, [syncStatus]);

  const handleEnable = async () => {
    if (!isSupported) {
      onNotify('This browser does not support desktop or mobile notifications.', true);
      return;
    }
    setBusy(true);
    try {
      const nextPermission = await Notification.requestPermission();
      setPermission(nextPermission);
      if (nextPermission !== 'granted') {
        onNotify('Notifications were blocked. Allow them in your browser settings to get alerts.', true);
        return;
      }

      if (pushSupported) {
        const cfgRes = await fetch('/api/admin/notifications/config', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const cfg = (await cfgRes.json()) as { publicKey?: string };
        if (cfgRes.ok && cfg.publicKey) {
          const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
          await navigator.serviceWorker.ready;
          let sub = await reg.pushManager.getSubscription();
          if (!sub) {
            sub = await reg.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey: urlBase64ToUint8Array(cfg.publicKey),
            });
          }
          const subRes = await fetch('/api/admin/notifications/subscribe', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ subscription: sub.toJSON() }),
          });
          if (subRes.ok) {
            const saved = (await subRes.json()) as { subscribedCount?: number };
            setIsSubscribed(true);
            setSubscribedCount(saved.subscribedCount ?? 1);
            onNotify('Customer request push notifications are now active on this device.');
            return;
          }
        }
      }

      setIsSubscribed(false);
      onNotify('Browser alerts enabled while this admin portal tab is open.');
    } catch {
      onNotify('Could not enable background push on this browser. Live in-app alerts remain active.', true);
    } finally {
      setBusy(false);
    }
  };

  const handleDisable = async () => {
    setBusy(true);
    try {
      if (pushSupported) {
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();
        if (sub) {
          await fetch('/api/admin/notifications/unsubscribe', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ endpoint: sub.endpoint }),
          });
          await sub.unsubscribe();
        }
      }
      setIsSubscribed(false);
      await syncStatus();
      onNotify('Push alerts disabled for this device.');
    } catch {
      onNotify('Could not disable push alerts right now.', true);
    } finally {
      setBusy(false);
    }
  };

  const handleTest = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/admin/notifications/test', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = (await res.json()) as { sent?: number; failed?: number };
      if (res.ok && (json.sent ?? 0) > 0) {
        onNotify(`Test push notification sent to ${json.sent} device(s).`);
        return;
      }
      // Fallback: fire immediate local browser notification if permission is granted
      if (isSupported && Notification.permission === 'granted') {
        if ('serviceWorker' in navigator) {
          try {
            const reg = await navigator.serviceWorker.ready;
            await reg.showNotification('Instant Cuts Alerts Active', {
              body: 'You will be alerted here whenever a customer sends a new request.',
              icon: '/pwa-192x192.png',
              badge: '/pwa-192x192.png',
              tag: `ic-local-test-${Date.now()}`,
            });
            onNotify('Test notification displayed on this device.');
            return;
          } catch {
            // Fall through to window Notification
          }
        }
        new Notification('Instant Cuts Alerts Active', {
          body: 'You will be alerted here whenever a customer sends a new request.',
          icon: '/pwa-192x192.png',
        });
        onNotify('Test notification displayed on this device.');
        return;
      }
      onNotify('Enable notifications first to receive alerts on this device.', true);
    } catch {
      onNotify('Could not send test notification.', true);
    } finally {
      setBusy(false);
    }
  };

  const alertsActive = permission === 'granted';

  return (
    <div className="rounded-2xl border border-emerald-500/20 bg-gradient-to-br from-emerald-950/20 via-[#0c0c12] to-[#0a0a12] p-5 md:p-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div className="flex items-start gap-3.5">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${
              alertsActive
                ? 'border-emerald-400/40 bg-emerald-500/20 text-emerald-300'
                : permission === 'denied'
                  ? 'border-rose-400/40 bg-rose-500/15 text-rose-300'
                  : 'border-amber-400/40 bg-amber-500/15 text-amber-300'
            }`}
          >
            {alertsActive ? (
              <BellRing className="h-5 w-5" aria-hidden="true" />
            ) : permission === 'denied' ? (
              <BellOff className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Bell className="h-5 w-5" aria-hidden="true" />
            )}
          </div>
          <div>
            <h3 className="font-display text-base font-semibold text-white">
              Customer Request Notifications
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-zinc-400">
              {permission === 'denied'
                ? 'Notifications are blocked in your browser. Allow notifications in site settings to receive instant customer request alerts.'
                : alertsActive && isSubscribed
                  ? `Active on this device (${subscribedCount} subscribed device${subscribedCount === 1 ? '' : 's'}). You will be notified whenever a customer submits a request.`
                  : alertsActive
                    ? 'Browser alerts enabled. Click Enable Background Push if you want alerts even when this tab is closed.'
                    : 'Turn on alerts to get notified instantly whenever a customer submits an enquiry.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'Mute alert chime' : 'Enable alert chime'}
            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/15 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:bg-white/10"
          >
            {soundEnabled ? (
              <>
                <Volume2 className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
                <span>Sound On</span>
              </>
            ) : (
              <>
                <VolumeX className="h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />
                <span>Muted</span>
              </>
            )}
          </button>

          {alertsActive && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleTest()}
              className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-cyan-400/35 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 transition-colors hover:bg-cyan-500/25 disabled:opacity-60"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Test Alert</span>
            </button>
          )}

          {alertsActive && isSubscribed ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleDisable()}
              className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/15 px-3.5 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:border-rose-400/40 hover:text-rose-300 disabled:opacity-60"
            >
              Turn Off Push
            </button>
          ) : (
            <button
              type="button"
              disabled={busy || permission === 'denied'}
              onClick={() => void handleEnable()}
              className="btn-emerald-interactive inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-4 py-1.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Bell className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{alertsActive ? 'Enable Background Push' : 'Allow Notifications'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
