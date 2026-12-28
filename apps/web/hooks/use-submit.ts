'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { createApiClient } from '@ketedei/business-logic';
import { errorText } from '@ketedei/i18n';
import { useI18n } from '@/components/i18n-provider';

export const api = createApiClient('');

type Request<T> = {
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  body?: unknown;
  success?: string;
  onSuccess?: (data: T) => void;
  /** Return true when the screen shows the problem itself, to skip the message. */
  onError?: (code: string) => boolean | void;
};

/** Sends one request at a time, keeps the server's field errors, and refreshes the page's data on success. */
export function useSubmit<T = unknown>() {
  const { t } = useI18n();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  async function submit({ method, path, body, success, onSuccess, onError }: Request<T>) {
    if (pending) return;
    setPending(true);
    setErrors({});
    const result = await api<T>(method, path, body);
    setPending(false);
    if (!result.ok) {
      setErrors(result.error.fields ?? {});
      if (!onError?.(result.error.code)) toast.error(errorText(t, result.error.code));
      return;
    }
    if (success) toast.success(success);
    if (onSuccess) onSuccess(result.data);
    else router.refresh();
  }
  return { submit, pending, errors };
}

export const formValues = (event: React.FormEvent<HTMLFormElement>) => {
  event.preventDefault();
  return Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
};
