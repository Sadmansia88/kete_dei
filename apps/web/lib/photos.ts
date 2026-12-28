import 'server-only';
import { env } from './env';

export const photoUrl = (path: string | null) => (path ? `${env.supabaseUrl}/storage/v1/object/public/salon-photos/${path}` : null);

/** Trusts the file's first bytes, never its name or declared type. */
export function sniffPhoto(bytes: Uint8Array): { extension: 'jpg' | 'webp'; type: string } | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { extension: 'jpg', type: 'image/jpeg' };
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return { extension: 'webp', type: 'image/webp' };
  return null;
}
