import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { getLocales } from 'expo-localization';
import type { Session } from '@supabase/supabase-js';
import { createTranslator } from '@ketedei/i18n';
import type { Locale } from '@ketedei/types';
import { supabase } from '@/services/supabase';

type Value = { session: Session | null; ready: boolean; locale: Locale; setLocale: (l: Locale) => void; t: ReturnType<typeof createTranslator> };
const Context = createContext<Value | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [locale, setLocale] = useState<Locale>(() => (getLocales()[0]?.languageCode === 'bn' ? 'bn' : 'en'));

  useEffect(() => {
    // Fires once with the saved session, then on every change.
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const value = useMemo(() => ({ session, ready, locale, setLocale, t: createTranslator(locale) }), [session, ready, locale]);
  return <Context value={value}>{children}</Context>;
}

export function useApp() {
  const value = useContext(Context);
  if (!value) throw new Error('useApp must be used inside AppProvider');
  return value;
}
