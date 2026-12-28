import { route } from '@/lib/api/route';
import { deliverPushes } from '@/lib/push';

/** The database's clock calls this. It only sends what is already waiting, so an outsider calling it changes nothing. */
export const POST = route({ auth: false, machine: true, limit: { name: 'deliver', max: 30, seconds: 60 } }, async () => {
  await deliverPushes();
});
