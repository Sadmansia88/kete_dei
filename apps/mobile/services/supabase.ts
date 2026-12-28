import { AppState } from 'react-native';
import { createClient } from '@supabase/supabase-js';
import { createApiClient } from '@ketedei/business-logic';
import type { Database } from '@ketedei/types';
import { secureStorage } from './secure-storage';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const apiUrl = process.env.EXPO_PUBLIC_API_URL;
if (!url || !key || !apiUrl) throw new Error('Copy apps/mobile/.env.example to .env and fill it in.');

export const supabase = createClient<Database>(url, key, {
  auth: { storage: secureStorage, storageKey: 'ketedei-session', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
});

AppState.addEventListener('change', (state) => {
  if (state === 'active') void supabase.auth.startAutoRefresh();
  else void supabase.auth.stopAutoRefresh();
});

/** The same API and the same rules as the web app. */
export const api = createApiClient(apiUrl, async () => (await supabase.auth.getSession()).data.session?.access_token ?? null);
