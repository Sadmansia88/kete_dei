'use client';

import { useRouter } from 'next/navigation';
import { Languages, LogOut, SunMoon } from 'lucide-react';
import { stopPush } from '@/components/live/push-control';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/components/i18n-provider';
import { useSubmit } from '@/hooks/use-submit';

const YEAR = 31_536_000;
const remember = (name: string, value: string) => {
  document.cookie = `${name}=${value}; path=/; max-age=${YEAR}; samesite=lax`;
};

export function PreferenceControls() {
  const { locale, t } = useI18n();
  const router = useRouter();
  const other = locale === 'bn' ? 'en' : 'bn';
  return (
    <>
      <Button variant="ghost" size="sm" lang={other} onClick={() => { remember('locale', other); router.refresh(); }}>
        <Languages aria-hidden /> {other === 'bn' ? 'বাংলা' : 'English'}
      </Button>
      <Button variant="ghost" size="icon" aria-label={t('theme.toggle')} onClick={() => {
        const dark = document.documentElement.classList.toggle('dark');
        remember('theme', dark ? 'dark' : 'light');
      }}>
        <SunMoon aria-hidden />
      </Button>
    </>
  );
}

export function SignOutButton() {
  const { t } = useI18n();
  const { submit, pending } = useSubmit();
  return (
    <Button variant="ghost" size="sm" pending={pending}
      onClick={async () => { await stopPush().catch(() => undefined); await submit({ method: 'POST', path: '/auth/sign-out', onSuccess: () => window.location.assign('/') }); }}>
      {!pending && <LogOut aria-hidden />} {t('nav.signout')}
    </Button>
  );
}
