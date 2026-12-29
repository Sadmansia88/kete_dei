'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * What a page change looks like: the pole runs under the header while the next page is fetched, then the scissors in the
 * logo close once and the new page comes up. Back comes down instead. The first page of a visit just appears.
 */
export function PageMotion() {
  const path = usePathname();
  const query = useSearchParams().toString();
  const [loading, setLoading] = useState(false);
  const last = useRef(path);
  const back = useRef(false);

  useEffect(() => {
    const start = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.('a');
      if (!link?.href || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || link.target || link.hasAttribute('download')) return;
      const to = new URL(link.href, location.href);
      if (to.origin === location.origin && to.pathname + to.search !== location.pathname + location.search) setLoading(true);
    };
    const pop = () => { back.current = true; };
    document.addEventListener('click', start, true);
    window.addEventListener('popstate', pop);
    return () => { document.removeEventListener('click', start, true); window.removeEventListener('popstate', pop); };
  }, []);

  useEffect(() => {
    setLoading(false);
    if (last.current === path) return;
    last.current = path;
    const from = back.current ? -20 : 20;
    back.current = false;
    if (still()) return;
    document.getElementById('main')?.animate([{ opacity: 0, transform: `translateY(${from}px)` }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)' });
    for (const blade of document.querySelectorAll('header .logo [data-blade]')) {
      const close = blade.getAttribute('data-blade') === 'a' ? 32 : -32;
      blade.animate([{ transform: 'none' }, { transform: `rotate(${close}deg)`, offset: 0.4 }, { transform: 'none' }], { duration: 460, easing: 'ease-in-out' });
    }
  }, [path, query]);

  // A page that never arrives (lost connection) must not leave the bar running.
  useEffect(() => {
    if (!loading) return;
    const timer = setTimeout(() => setLoading(false), 10_000);
    return () => clearTimeout(timer);
  }, [loading]);

  return loading ? <div aria-hidden className="pole pole-turning load-bar fixed inset-x-0 top-0 z-50 h-1" /> : null;
}
