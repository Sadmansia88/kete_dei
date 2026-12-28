'use client';

import { createContext, useContext, useMemo } from 'react';
import { createTranslator, type Translate } from '@ketedei/i18n';
import type { Locale } from '@ketedei/types';

const Context = createContext<{ locale: Locale; t: Translate } | null>(null);

export function I18nProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  const value = useMemo(() => ({ locale, t: createTranslator(locale) }), [locale]);
  return <Context value={value}>{children}</Context>;
}

export function useI18n() {
  const value = useContext(Context);
  if (!value) throw new Error('useI18n must be used inside I18nProvider');
  return value;
}
