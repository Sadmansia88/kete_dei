import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export type SignInAs = 'customer' | 'salon';
export const signInAs = (value: unknown): SignInAs => (value === 'salon' ? 'salon' : 'customer');

/** Only same-site paths may be used as a post-login destination. */
export const safeNext = (next: unknown, fallback = '/start') =>
  typeof next === 'string' && /^\/(?![/\\])[^\\\s]*$/.test(next) ? next : fallback;
