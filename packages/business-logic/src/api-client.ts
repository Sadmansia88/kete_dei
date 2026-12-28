import type { ApiResult } from '@ketedei/types';

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/** One client for web (session cookie) and mobile (bearer token). It never throws: failures come back as codes. */
export function createApiClient(baseUrl: string, getToken?: () => Promise<string | null>) {
  return async function api<T>(method: Method, path: string, body?: unknown): Promise<ApiResult<T>> {
    try {
      const token = await getToken?.();
      const res = await fetch(`${baseUrl}/api/v1${path}`, {
        method,
        headers: {
          ...(body === undefined ? {} : { 'content-type': 'application/json' }),
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      return (await res.json()) as ApiResult<T>;
    } catch {
      return { ok: false, error: { code: 'network' } };
    }
  };
}
