'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { LocateFixed } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/components/i18n-provider';

export function NearMe({ query, active }: { query: string; active: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  if (active) return <span className="flex items-center gap-1.5 text-sm font-semibold text-gold-ink"><LocateFixed className="size-4" aria-hidden /> {t('find.near.on')}</span>;

  const locate = () => {
    const failed = () => { setPending(false); toast.error(t('find.near.denied')); };
    if (!navigator.geolocation) return failed();
    setPending(true);
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      setPending(false);
      const params = new URLSearchParams(query);
      // About 100 metres: close enough to sort by, and less exact than a home address.
      params.set('lat', coords.latitude.toFixed(3));
      params.set('lng', coords.longitude.toFixed(3));
      router.push(`/salons?${params}`);
    }, failed, { timeout: 10_000, maximumAge: 300_000 });
  };
  return <Button variant="outline" size="sm" pending={pending} onClick={locate}>{!pending && <LocateFixed aria-hidden />} {t('find.near')}</Button>;
}
