import 'server-only';
import { cookies, headers } from 'next/headers';
import { cache } from 'react';
import { createTranslator } from '@ketedei/i18n';
import type { Locale } from '@ketedei/types';

export const getLocale = cache(async (): Promise<Locale> => {
  const saved = (await cookies()).get('locale')?.value;
  if (saved === 'en' || saved === 'bn') return saved;
  return (await headers()).get('accept-language')?.toLowerCase().startsWith('bn') ? 'bn' : 'en';
});

export async function getI18n() {
  const locale = await getLocale();
  return { locale, t: createTranslator(locale) };
}
