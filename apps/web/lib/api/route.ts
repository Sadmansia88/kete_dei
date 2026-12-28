import 'server-only';
import { after, NextResponse, type NextRequest } from 'next/server';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import type { ZodType } from 'zod';
import type { Database } from '@ketedei/types';
import { fieldErrors, uuid } from '@ketedei/validation';
import { bearerClient, serviceClient, userClient } from '../supabase';
import { deliverPushes } from '../push';
import { ApiFailure, toFailure } from './errors';

type Db = SupabaseClient<Database>;
type Limit = { name: string; max: number; seconds: number };
type Context<B> = { req: NextRequest; db: Db; user: User | null; body: B; params: Record<string, string>; ip: string };
type Options<B> = {
  auth?: boolean;
  body?: ZodType<B>;
  limit?: Limit;
  /** Send push alerts once the answer has gone out. */
  notifies?: boolean;
  /** Called by a server, which sends no Origin. Only for endpoints that use no session. */
  machine?: boolean;
};

const WRITE_LIMIT: Limit = { name: 'write', max: 60, seconds: 60 };

export async function limit(name: string, subject: string, max: number, seconds: number) {
  const { data, error } = await serviceClient().rpc('consume_rate_limit', { p_key: `${name}:${subject}`, p_max: max, p_window_seconds: seconds });
  if (error) throw error;
  if (!data) throw new ApiFailure('rate_limited', 429);
}

/** Cookie sessions must come from our own pages; bearer tokens cannot be sent by a foreign site. */
function assertSameOrigin(req: NextRequest) {
  const origin = req.headers.get('origin');
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== host) throw new ApiFailure('forbidden', 403);
}

/** Every endpoint goes through here: origin, sign-in, rate limit, validation, error shape and logging. */
export function route<T, B = undefined>(options: Options<B>, handler: (ctx: Context<B>) => Promise<T>) {
  return async (req: NextRequest, { params }: { params: Promise<Record<string, string>> }) => {
    const started = Date.now();
    let status = 200;
    let code: string | undefined;
    let user: User | null = null;
    try {
      const token = /^Bearer (.+)$/.exec(req.headers.get('authorization') ?? '')?.[1];
      const writing = req.method !== 'GET';
      if (writing && !token && !options.machine) assertSameOrigin(req);

      const db: Db = token ? bearerClient(token) : await userClient();
      if (options.auth !== false) {
        user = (await db.auth.getUser(token)).data.user;
        if (!user) throw new ApiFailure('not_authenticated', 401);
      }
      const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
      const rule = options.limit ?? (writing ? WRITE_LIMIT : null);
      if (rule) await limit(rule.name, user?.id ?? ip, rule.max, rule.seconds);

      const path = (await params) ?? {}; // undefined on routes without a dynamic segment
      for (const value of Object.values(path)) if (!uuid.safeParse(value).success) throw new ApiFailure('not_found', 404);

      let body = undefined as B;
      if (options.body) {
        const parsed = options.body.safeParse(await req.json().catch(() => null));
        if (!parsed.success) throw new ApiFailure('invalid_input', 422, fieldErrors(parsed.error));
        body = parsed.data;
      }
      const data = await handler({ req, db, user, body, params: path, ip });
      if (options.notifies) after(deliverPushes);
      return NextResponse.json({ ok: true, data: data ?? null });
    } catch (error) {
      const failure = toFailure(error);
      status = failure.status;
      code = failure.code;
      if (status >= 500) console.error('[api]', error);
      return NextResponse.json({ ok: false, error: { code: failure.code, fields: failure.fields } }, { status });
    } finally {
      console.info(JSON.stringify({ at: 'api', method: req.method, path: req.nextUrl.pathname, status, code, user: user?.id, ms: Date.now() - started }));
    }
  };
}
