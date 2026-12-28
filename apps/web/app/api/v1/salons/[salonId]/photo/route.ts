import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@ketedei/types';
import { ApiFailure, must } from '@/lib/api/errors';
import { route } from '@/lib/api/route';
import { sniffPhoto } from '@/lib/photos';

const MAX_BYTES = 4 * 1024 * 1024;

async function setCover(db: SupabaseClient<Database>, salonId: string, path: string | null) {
  const before = must(await db.from('salons').select('cover_path').eq('id', salonId).maybeSingle());
  must(await db.from('salons').update({ cover_path: path }).eq('id', salonId).select('id').maybeSingle());
  if (before.cover_path) {
    const { error } = await db.storage.from('salon-photos').remove([before.cover_path]);
    if (error) console.error('[api] old photo was not removed', error.message);
  }
}

export const PUT = route({ limit: { name: 'photo', max: 20, seconds: 3600 } }, async ({ db, req, params }) => {
  if (Number(req.headers.get('content-length') ?? 0) > MAX_BYTES) throw new ApiFailure('bad_photo', 413);
  const bytes = new Uint8Array(await req.arrayBuffer());
  const kind = bytes.length <= MAX_BYTES ? sniffPhoto(bytes) : null;
  if (!kind) throw new ApiFailure('bad_photo', 422);
  const path = `${params.salonId}/${crypto.randomUUID()}.${kind.extension}`;
  const { error } = await db.storage.from('salon-photos').upload(path, bytes, { contentType: kind.type, cacheControl: '31536000' });
  if (error) {
    console.error('[api] photo upload refused', error.message);
    throw new ApiFailure('forbidden', 403);
  }
  await setCover(db, params.salonId!, path);
});
export const DELETE = route({}, ({ db, params }) => setCover(db, params.salonId!, null));
