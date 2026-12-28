import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@ketedei/types';
import type { barberSchema } from '@ketedei/validation';
import type { z } from 'zod';

type SaveArgs = Database['public']['Functions']['save_barber']['Args'];

export const saveBarber = (db: SupabaseClient<Database>, salonId: string, barberId: string | null, b: z.output<typeof barberSchema>) =>
  // The generated types cannot say that these SQL arguments accept null.
  db.rpc('save_barber', {
    p_salon_id: salonId, p_barber_id: barberId, p_display_name: b.display_name, p_bio: b.bio,
    p_profile_id: b.profile_id, p_service_ids: b.service_ids, p_shifts: b.shifts, p_force: b.force,
  } as unknown as SaveArgs);
