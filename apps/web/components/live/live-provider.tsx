'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { RealtimeClient, type RealtimeChannel } from '@supabase/realtime-js';
import { api } from '@/hooks/use-submit';

type Listen = (topic: string, onChange: () => void, onState: (live: boolean) => void) => () => void;
const Context = createContext<Listen | null>(null);

/** Holds one connection for the whole site. Messages say only "changed"; each screen then asks the server again. */
export function LiveProvider({ url, apiKey, children }: { url: string; apiKey: string; children: React.ReactNode }) {
  const client = useRef<RealtimeClient | null>(null);
  const token = useRef({ value: '', expires: 0 });

  const connect = useCallback(() => (client.current ??= new RealtimeClient(`${url}/realtime/v1`, {
    params: { apikey: apiKey },
    accessToken: async () => {
      if (token.current.expires * 1000 < Date.now() + 60_000) {
        const result = await api<{ token: string; expires_at: number }>('GET', '/auth/realtime-token');
        if (!result.ok) return null;
        token.current = { value: result.data.token, expires: result.data.expires_at };
      }
      return token.current.value;
    },
  })), [url, apiKey]);

  const listen = useCallback<Listen>((topic, onChange, onState) => {
    let stopped = false;
    let channel: RealtimeChannel | undefined;
    const live = connect();
    void live.setAuth().then(() => {
      if (stopped) return;
      channel = live.channel(topic, { config: { private: true } })
        .on('broadcast', { event: 'changed' }, onChange)
        .subscribe((status) => {
          onState(status === 'SUBSCRIBED');
          if (status === 'SUBSCRIBED') onChange(); // catch up on whatever happened while disconnected
        });
    }).catch(() => onState(false));
    return () => { stopped = true; if (channel) void live.removeChannel(channel); };
  }, [connect]);

  return <Context value={listen}>{children}</Context>;
}

/** Runs onChange after every change on a topic. Reports whether the connection is up, so callers can fall back to asking. */
export function useLive(topic: string, onChange: () => void): boolean {
  const listen = useContext(Context);
  const [live, setLive] = useState(false);
  const latest = useRef(onChange);
  useEffect(() => { latest.current = onChange; });
  useEffect(() => {
    if (!listen) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stop = listen(topic, () => { clearTimeout(timer); timer = setTimeout(() => latest.current(), 250); }, setLive);
    return () => { clearTimeout(timer); stop(); };
  }, [listen, topic]);
  return live;
}
