'use client';

import { useCallback, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { noticeText } from '@ketedei/i18n';
import { useI18n } from '@/components/i18n-provider';
import { api } from '@/hooks/use-submit';
import { useLive } from './live-provider';

type Row = { id: string; kind: string; salon_id: string | null; data: unknown; read_at: string | null; created_at: string };

function chime() {
  try {
    const audio = new AudioContext();
    [660, 880, 660, 880].forEach((pitch, i) => {
      const tone = audio.createOscillator();
      const volume = audio.createGain();
      tone.frequency.value = pitch;
      volume.gain.value = 0.15;
      tone.connect(volume).connect(audio.destination);
      tone.start(audio.currentTime + i * 0.25);
      tone.stop(audio.currentTime + i * 0.25 + 0.2);
    });
  } catch { /* Browsers stay silent until the person has touched the page. */ }
  navigator.vibrate?.([200, 100, 200, 100, 200]);
}

/** Shows new notices on whatever page is open. */
export function NoticeListener({ userId }: { userId: string }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const seen = useRef<Set<string> | null>(null);

  const check = useCallback(async () => {
    const result = await api<Row[]>('GET', '/notifications');
    if (!result.ok) return;
    const known = seen.current;
    seen.current = new Set([...(known ?? []), ...result.data.map((n) => n.id)]);
    if (!known) return; // the first look only learns what is already there
    const fresh = result.data.filter((n) => !n.read_at && !known.has(n.id));
    if (fresh.length === 0) return;
    for (const n of fresh.reverse()) {
      const notice = noticeText(n, t, locale);
      if (!notice) continue;
      const turn = n.kind === 'turn_called';
      if (turn) chime();
      toast(notice.text, { id: turn ? 'turn' : n.id, duration: turn ? Infinity : 8000, closeButton: turn, action: { label: t('nt.open'), onClick: () => router.push(notice.href) } });
    }
    router.refresh();
  }, [t, locale, router]);

  const live = useLive(`user:${userId}`, check);
  useEffect(() => { void check(); }, [check]);
  useEffect(() => {
    if (live) return;
    const timer = setInterval(() => { if (document.visibilityState === 'visible') void check(); }, 20_000);
    return () => clearInterval(timer);
  }, [check, live]);
  return null;
}
