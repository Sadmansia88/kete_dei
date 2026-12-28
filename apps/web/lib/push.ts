import 'server-only';
import webpush from 'web-push';
import { createTranslator, noticeText } from '@ketedei/i18n';
import { must } from './api/errors';
import { siteUrl } from './site-url';
import { serviceClient } from './supabase';

type Keys = { public_key: string; private_key: string };
let cached: Keys | undefined;

/** One key pair for the whole site, made the first time it is needed and kept in the database's private schema. */
export async function pushKeys(): Promise<Keys> {
  if (cached) return cached;
  const db = serviceClient();
  const saved = must(await db.rpc('push_keys'))[0];
  if (saved) return (cached = saved);
  const { publicKey, privateKey } = webpush.generateVAPIDKeys();
  return (cached = must(await db.rpc('push_keys', { p_public: publicKey, p_private: privateKey }))[0]!);
}

/** Sends every waiting notice once. A failure here never fails the action that caused it. */
export async function deliverPushes(): Promise<void> {
  try {
    const db = serviceClient();
    const waiting = must(await db.rpc('claim_pushes'));
    if (waiting.length === 0) return;
    const keys = await pushKeys();
    const site = siteUrl();
    await Promise.all(waiting.map(async (n) => {
      const notice = noticeText(n, createTranslator(n.locale), n.locale);
      if (!notice) return;
      try {
        await webpush.sendNotification(
          { endpoint: n.endpoint, keys: { p256dh: n.p256dh, auth: n.auth } },
          JSON.stringify({ title: createTranslator(n.locale)('brand'), body: notice.text, url: notice.href, tag: n.kind.startsWith('turn_') ? 'turn' : n.notification_id }),
          { vapidDetails: { subject: site.startsWith('https://') ? site : 'mailto:dev@ketedei.test', publicKey: keys.public_key, privateKey: keys.private_key }, TTL: 600, urgency: 'high', timeout: 5000 },
        );
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) await db.rpc('delete_push_subscription', { p_endpoint: n.endpoint }); // the browser unsubscribed
        else console.error('[push] not delivered', status ?? (error as Error).message);
      }
    }));
  } catch (error) {
    console.error('[push] delivery failed', error);
  }
}
