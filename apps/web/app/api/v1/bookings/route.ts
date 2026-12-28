import { bookingSchema } from '@ketedei/validation';
import { must } from '@/lib/api/errors';
import { route } from '@/lib/api/route';

export const POST = route({ notifies: true, body: bookingSchema, limit: { name: 'book', max: 20, seconds: 3600 } }, async ({ db, body }) => ({
  id: must(await db.rpc('create_booking', {
    p_key: body.key,
    p_salon_id: body.salon_id,
    p_service_ids: body.service_ids,
    p_mode: body.mode,
    p_barber_id: body.barber_id ?? undefined,
    p_date: body.date ?? undefined,
    p_starts_at: body.starts_at ?? undefined,
    p_guest_name: body.guest_name ?? undefined,
  })),
}));
