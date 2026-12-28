import 'server-only';
import { cookies, headers } from 'next/headers';
import { cache } from 'react';
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@ketedei/types';
import { env } from './env';
import { sessionCookie } from './site-url';

/** Acts as the signed-in user, so Row Level Security applies to every query. */
export async function userClient() {
  const [store, incoming] = await Promise.all([cookies(), headers()]);
  return createServerClient<Database>(env.supabaseUrl, env.publishableKey, {
    cookieOptions: sessionCookie(),
    // The sign-in history should name the visitor's browser, not this server.
    global: { headers: { 'User-Agent': incoming.get('user-agent') ?? 'node' } },
    cookies: {
      getAll: () => store.getAll(),
      setAll: (items) => {
        try {
          for (const { name, value, options } of items) store.set(name, value, options);
        } catch {
          // Pages cannot set cookies while rendering; proxy.ts has already refreshed the session.
        }
      },
    },
  });
}

const noSession = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };

export const bearerClient = (token: string) =>
  createClient<Database>(env.supabaseUrl, env.publishableKey, { ...noSession, global: { headers: { Authorization: `Bearer ${token}` } } });

/** Bypasses Row Level Security. Used for rate limiting and sending push alerts, nothing else. */
export const serviceClient = () => createClient<Database>(env.supabaseUrl, env.secretKey, noSession);

export const getUser = cache(async () => {
  const supabase = await userClient();
  const { data } = await supabase.auth.getUser();
  return data.user;
});
