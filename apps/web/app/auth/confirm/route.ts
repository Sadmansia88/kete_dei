import { NextResponse, type NextRequest } from 'next/server';
import { env } from '@/lib/env';
import { userClient } from '@/lib/supabase';
import { safeNext } from '@/lib/utils';

/** Email links land here. The token works once and only for its own purpose. */
export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams;
  const token_hash = query.get('token_hash');
  const type = query.get('type');
  if (token_hash && (type === 'email' || type === 'recovery')) {
    const { error } = await (await userClient()).auth.verifyOtp({ type, token_hash });
    if (!error) return NextResponse.redirect(new URL(safeNext(query.get('next')), env.siteUrl));
  }
  return NextResponse.redirect(new URL('/login?notice=link_failed', env.siteUrl));
}
