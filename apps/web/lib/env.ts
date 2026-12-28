import 'server-only';
import { siteUrl } from './site-url';

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}. See apps/web/.env.example.`);
  return value;
}

export const env = {
  get supabaseUrl() { return required('SUPABASE_URL'); },
  get publishableKey() { return required('SUPABASE_PUBLISHABLE_KEY'); },
  get secretKey() { return required('SUPABASE_SECRET_KEY'); },
  get siteUrl() { return siteUrl(); },
};
