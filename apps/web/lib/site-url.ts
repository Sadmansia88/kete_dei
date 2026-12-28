/** The public address: SITE_URL when set, otherwise the production domain that Vercel provides. */
export function siteUrl(): string {
  const url = process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
  if (!url) throw new Error('Missing environment variable SITE_URL. See apps/web/.env.example.');
  return url;
}

/** The session cookie is httpOnly, so no script in the page can read it. */
export const sessionCookie = () => ({ httpOnly: true, sameSite: 'lax' as const, secure: siteUrl().startsWith('https://'), path: '/' });
