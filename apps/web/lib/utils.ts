import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

/** Only same-site paths may be used as a post-login destination. */
export const safeNext = (next: unknown, fallback = '/account') =>
  typeof next === 'string' && /^\/(?![/\\])[^\\\s]*$/.test(next) ? next : fallback;
