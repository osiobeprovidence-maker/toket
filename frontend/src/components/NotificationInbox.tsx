import { useEffect, useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import { makeFunctionReference } from 'convex/server';
import { eventEnabled } from './events/EventExperience';
import { EventPreferences } from './events/EventPreferences';

const ref = (name: string) => makeFunctionReference(name) as any;
const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
type Notice = { _id: string; title: string; body: string; read: boolean; eventDate: string };

function pushError(error: unknown) {
  if (error instanceof Error && /push service|registration failed|subscription failed|abort/i.test(error.message)) {
    return 'Your browser’s push service could not register this device. Try Tocket in a regular Chrome, Edge or Firefox window, check your connection and notification permissions, then retry. Your Tocket inbox still works.';
  }
  return error instanceof Error ? error.message : 'Could not update notifications.';
}

export function NotificationInbox() {
  const notices = useQuery(ref('notifications:list')) as Notice[] | undefined;
  const key = useQuery(ref('notifications:publicKey')) as string | undefined;
  const configure = useMutation(ref('notifications:configure'));
  const read = useMutation(ref('notifications:read'));
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => { void configure({ zone: zone() }).catch(() => {}); }, [configure]);
  useEffect(() => {
    let cancelled = false;
    if ('serviceWorker' in navigator) void navigator.serviceWorker.getRegistration('/notification-worker.js').then(async r => {
      const sub = await r?.pushManager.getSubscription();
      const json = sub?.toJSON();
      if (!json?.endpoint || !json.keys?.p256dh || !json.keys.auth) return;
      await configure({ zone: zone(), subscription: { endpoint: json.endpoint, p256dh: json.keys.p256dh, auth: json.keys.auth } });
      if (!cancelled) setEnabled(true);
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [configure]);
  async function toggle() {
    if (busy) return;
    setMessage('');
    setBusy(true);
    try {
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) throw new Error('This browser does not support device notifications. Your Tocket inbox is still available.');
      if (!window.isSecureContext) throw new Error('Device notifications require a secure connection.');
      if (enabled) {
        const reg = await navigator.serviceWorker.getRegistration('/notification-worker.js');
        const existing = await reg?.pushManager.getSubscription();
        if (existing) {
          await configure({ zone: zone(), remove: existing.endpoint });
          await existing.unsubscribe();
        }
        setEnabled(false); setMessage('Device notifications turned off.'); return;
      }
      if (!key) throw new Error('Device notifications are not configured yet. Please try again shortly.');
      const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
      if (permission !== 'granted') throw new Error('Allow notifications in your browser’s site settings to continue.');
      const raw = atob(key.replace(/-/g,'+').replace(/_/g,'/'));
      const applicationServerKey = Uint8Array.from(raw, c => c.charCodeAt(0));
      if (applicationServerKey.length !== 65 || applicationServerKey[0] !== 4) throw new Error('The notification key is invalid. Please contact support.');
      await navigator.serviceWorker.register('/notification-worker.js');
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      const oldKey = sub?.options.applicationServerKey;
      if (sub && oldKey && (new Uint8Array(oldKey).length !== applicationServerKey.length || new Uint8Array(oldKey).some((v, i) => v !== applicationServerKey[i]))) {
        await configure({ zone: zone(), remove: sub.endpoint });
        await sub.unsubscribe();
        sub = null;
      }
      if (!sub) {
        try {
          sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey });
        } catch (e) {
          if (!(e instanceof Error) || !/push service|registration failed|abort/i.test(e.message)) throw e;
          await new Promise(resolve => setTimeout(resolve, 1500));
          sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey });
        }
      }
      const json = sub.toJSON();
      if (!json.endpoint || !json.keys?.p256dh || !json.keys.auth) throw new Error('Could not register this device.');
      await configure({ zone: zone(), subscription: { endpoint: json.endpoint, p256dh: json.keys.p256dh, auth: json.keys.auth } });
      setEnabled(true); setMessage('Device notifications enabled.');
    } catch (e) { setMessage(pushError(e)); }
    finally { setBusy(false); }
  }
  return <section className="mx-auto max-w-3xl px-5 py-8 space-y-5">
    <h1 className="font-display text-3xl font-semibold">Notification inbox</h1>
    <p className="text-sm text-[#646870] dark:text-[#9499A6]">Get a reminder the day before your event, from 9 AM in your local time.</p>
    <button type="button" disabled={busy} onClick={() => void toggle()} className="rounded-xl bg-[#1A56DB] px-4 py-3 text-white font-medium disabled:opacity-60">{busy ? 'Updating…' : enabled ? 'Turn off device notifications' : 'Enable device notifications'}</button>
    {eventEnabled && <EventPreferences />}
    {message && <p role="status" className="text-sm">{message}</p>}
    {notices === undefined ? <p>Loading reminders…</p> : notices.length === 0 ? <p className="text-sm">Your event reminders will appear here.</p> :
      notices.map(n => <button key={n._id} type="button" onClick={() => void read({ id: n._id })} className="block w-full rounded-2xl border border-black/10 dark:border-white/10 p-4 text-left">
        <span className="font-semibold">{n.title}{!n.read && ' · New'}</span><span className="block text-sm mt-1">{n.body}</span><span className="block text-xs mt-2">{n.eventDate}</span>
      </button>)}
  </section>;
}
