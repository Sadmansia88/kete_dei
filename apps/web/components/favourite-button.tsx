'use client';

import { usePathname, useRouter } from 'next/navigation';
import { Heart } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/components/i18n-provider';
import { useSubmit } from '@/hooks/use-submit';
import { cn } from '@/lib/utils';

export function FavouriteButton({ salonId, saved, signedIn }: { salonId: string; saved: boolean; signedIn: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const path = usePathname();
  const { submit, pending } = useSubmit();
  return (
    <Button variant="outline" pending={pending} aria-pressed={saved} onClick={() =>
      signedIn ? submit({ method: saved ? 'DELETE' : 'PUT', path: `/favourites/${salonId}` }) : router.push(`/login?next=${encodeURIComponent(path)}`)}>
      {!pending && <Heart aria-hidden className={cn(saved && 'fill-gold text-gold-ink')} />} {t(saved ? 'fav.remove' : 'fav.add')}
    </Button>
  );
}
