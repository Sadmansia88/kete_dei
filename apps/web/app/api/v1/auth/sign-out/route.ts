import { route } from '@/lib/api/route';

export const POST = route({ auth: false }, async ({ db }) => {
  await db.auth.signOut({ scope: 'local' });
});
