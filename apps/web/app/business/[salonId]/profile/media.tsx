'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ImagePlus, MapPin } from 'lucide-react';
import { toast } from 'sonner';
import { errorText } from '@ketedei/i18n';
import type { ApiResult } from '@ketedei/types';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/components/i18n-provider';
import { useSubmit } from '@/hooks/use-submit';

/** Redraws the picture at a sensible size. This also drops the location that phones hide inside photos. */
async function shrink(file: File): Promise<Blob> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('encode'))), 'image/jpeg', 0.82));
}

export function SalonPhoto({ salonId, photo, alt }: { salonId: string; photo: string | null; alt: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [sending, setSending] = useState(false);
  const remove = useSubmit();
  const path = `/salons/${salonId}/photo`;

  async function send(file: File) {
    setSending(true);
    try {
      const body = await shrink(file).catch(() => null);
      if (!body) { toast.error(t('error.bad_photo')); return; }
      const res = (await (await fetch(`/api/v1${path}`, { method: 'PUT', headers: { 'content-type': 'image/jpeg' }, body })).json()) as ApiResult<null>;
      if (res.ok) { toast.success(t('action.saved')); router.refresh(); } else toast.error(errorText(t, res.error.code));
    } catch {
      toast.error(t('error.network'));
    } finally {
      setSending(false);
      if (input.current) input.current.value = '';
    }
  }
  return (
    <section className="grid gap-4">
      <h2 className="border-b border-line pb-3 text-2xl">{t('photo.title')}</h2>
      {photo && <img src={photo} alt={alt} className="aspect-[16/9] w-full max-w-xl rounded-lg object-cover" />}
      <p className="text-muted">{t('photo.hint')}</p>
      <div className="flex flex-wrap gap-3">
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-label={t('photo.choose')} onChange={(e) => { const f = e.target.files?.[0]; if (f) void send(f); }} />
        <Button variant="outline" pending={sending} onClick={() => input.current?.click()}>{!sending && <ImagePlus aria-hidden />} {t(photo ? 'photo.replace' : 'photo.choose')}</Button>
        {photo && <Button variant="ghost" pending={remove.pending} onClick={() => remove.submit({ method: 'DELETE', path, success: t('action.saved') })}>{t('photo.remove')}</Button>}
      </div>
    </section>
  );
}

export function SalonLocation({ salonId, latitude, longitude }: { salonId: string; latitude: number | null; longitude: number | null }) {
  const { t } = useI18n();
  const [finding, setFinding] = useState(false);
  const { submit, pending } = useSubmit();
  const save = () => {
    const failed = () => { setFinding(false); toast.error(t('find.near.denied')); };
    if (!navigator.geolocation) return failed();
    setFinding(true);
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      setFinding(false);
      submit({ method: 'PUT', path: `/salons/${salonId}/location`, body: { latitude: coords.latitude, longitude: coords.longitude }, success: t('loc.saved') });
    }, failed, { enableHighAccuracy: true, timeout: 15_000 });
  };
  return (
    <section className="grid gap-4">
      <h2 className="border-b border-line pb-3 text-2xl">{t('loc.title')}</h2>
      <p className="max-w-[60ch] text-muted">{t('loc.hint')}</p>
      <div className="flex flex-wrap items-center gap-4">
        <Button variant="outline" pending={finding || pending} onClick={save}>{!finding && !pending && <MapPin aria-hidden />} {t('loc.save')}</Button>
        {latitude !== null && longitude !== null && <a className="underline" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${latitude},${longitude}`}>{t('loc.view')}</a>}
      </div>
    </section>
  );
}
