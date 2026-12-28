'use client';

import { useEffect, useState } from 'react';
import { BellRing } from 'lucide-react';
import { toast } from 'sonner';
import { errorText } from '@ketedei/i18n';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/components/i18n-provider';
import { api } from '@/hooks/use-submit';

type State = 'loading' | 'off' | 'on' | 'blocked' | 'ios' | 'unsupported';
const bytes = (key: string) => Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const current = async () => (await navigator.serviceWorker.getRegistration('/'))?.pushManager.getSubscription();

/** Called before signing out, so the next person on a shared phone does not get these alerts. */
export async function stopPush() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
  const subscription = await current();
  if (!subscription) return;
  await api('DELETE', '/push/subscription', { endpoint: subscription.endpoint });
  await subscription.unsubscribe();
}

export function PushControl({ compact }: { compact?: boolean }) {
  const { t } = useI18n();
  const [state, setState] = useState<State>('loading');
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const look = async (): Promise<State> => {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) return /iPhone|iPad/.test(navigator.userAgent) ? 'ios' : 'unsupported';
      if (Notification.permission === 'denied') return 'blocked';
      return (await current()) ? 'on' : 'off';
    };
    look().then(setState, () => setState('unsupported'));
  }, []);

  async function turnOn() {
    setPending(true);
    try {
      if ((await Notification.requestPermission()) !== 'granted') {
        setState(Notification.permission === 'denied' ? 'blocked' : 'off');
        return;
      }
      const key = await api<{ key: string }>('GET', '/push/subscription');
      if (!key.ok) { toast.error(errorText(t, key.error.code)); return; }
      await navigator.serviceWorker.register('/sw.js');
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key.data.key) });
      const { endpoint, keys } = subscription.toJSON();
      const saved = await api('PUT', '/push/subscription', { endpoint, keys });
      if (saved.ok) setState('on');
      else { await subscription.unsubscribe(); toast.error(errorText(t, saved.error.code)); }
    } catch {
      toast.error(t('error.internal'));
    } finally {
      setPending(false);
    }
  }
  async function turnOff() {
    setPending(true);
    try { await stopPush(); setState('off'); } catch { toast.error(t('error.internal')); }
    setPending(false);
  }

  if (state === 'loading' || state === 'unsupported' || (compact && state === 'on')) return null;
  return (
    <section className="grid justify-items-start gap-3 border-l-4 border-gold pl-5">
      <div>
        <h2 className="text-lg">{t(state === 'on' ? 'push.enabled' : 'push.title')}</h2>
        {state !== 'on' && <p className="text-muted">{t(state === 'blocked' ? 'push.blocked' : state === 'ios' ? 'push.ios' : 'push.body')}</p>}
      </div>
      {state === 'off' && <Button pending={pending} onClick={turnOn}>{!pending && <BellRing aria-hidden />} {t('push.on')}</Button>}
      {state === 'on' && <Button variant="outline" size="sm" pending={pending} onClick={turnOff}>{t('push.off')}</Button>}
    </section>
  );
}
