'use client';

import { useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useLive } from './live-provider';

/** Keeps a page current: at once while connected, every 15 seconds while not, and whenever the person comes back to it. */
export function LiveRefresh({ salonId }: { salonId: string }) {
  const router = useRouter();
  const refresh = useCallback(() => { if (document.visibilityState === 'visible') router.refresh(); }, [router]);
  const live = useLive(`salon:${salonId}`, refresh);
  useEffect(() => {
    // Even when connected, the expected time drifts with the clock, so ask now and then.
    const timer = setInterval(refresh, live ? 60_000 : 15_000);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('online', refresh);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', refresh); window.removeEventListener('online', refresh); };
  }, [live, refresh]);
  return <span hidden data-live={live} />;
}
