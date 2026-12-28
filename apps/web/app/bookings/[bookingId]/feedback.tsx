'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Star } from 'lucide-react';
import { formatNumber } from '@ketedei/business-logic';
import { fieldText } from '@ketedei/i18n';
import type { ReviewStatus } from '@ketedei/types';
import { useI18n } from '@/components/i18n-provider';
import { Stars } from '@/components/stars';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { TextArea } from '@/components/ui/field';
import { formValues, useSubmit } from '@/hooks/use-submit';

type Review = { rating: number; comment: string | null; status: ReviewStatus };

export function ReviewForm({ bookingId, review }: { bookingId: string; review: Review | null }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const { submit, pending, errors } = useSubmit();
  const [editing, setEditing] = useState(false);
  const [rating, setRating] = useState(review?.rating ?? 0);
  if (review && !editing) {
    return (
      <section className="grid justify-items-start gap-2 border-t border-line pt-6">
        <h2 className="text-xl">{t('rev.yours')}</h2>
        <Stars rating={review.rating} t={t} locale={locale} />
        {review.comment && <p className="whitespace-pre-line break-words">{review.comment}</p>}
        {review.status === 'hidden' && <p className="text-sm text-danger">{t('rev.hidden')}</p>}
        <Button variant="outline" size="sm" onClick={() => setEditing(true)}>{t('rev.edit')}</Button>
      </section>
    );
  }
  return (
    <section className="grid gap-4 border-t border-line pt-6">
      <div className="grid gap-1"><h2 className="text-xl">{t('rev.title')}</h2><p className="text-sm text-muted">{t('rev.lead')}</p></div>
      <form method="post" noValidate className="grid gap-5" onSubmit={(e) => submit({ method: 'PUT', path: `/bookings/${bookingId}/review`, body: { ...formValues(e), rating: rating || null },
        success: t('rev.done'), onSuccess: () => { setEditing(false); router.refresh(); } })}>
        <fieldset className="grid gap-1">
          <legend className="text-sm font-medium">{t('rev.rating')}</legend>
          <div className="flex">
            {[1, 2, 3, 4, 5].map((n) => (
              <label key={n} className="grid size-11 cursor-pointer place-items-center rounded-md text-gold-ink has-focus-visible:outline-2 has-focus-visible:outline-gold-ink">
                <input type="radio" name="stars" value={n} checked={rating === n} onChange={() => setRating(n)} className="sr-only" aria-label={t('rev.stars', { n: formatNumber(n, locale) })} />
                <Star className="size-7" fill={n <= rating ? 'currentColor' : 'none'} aria-hidden />
              </label>
            ))}
          </div>
          {errors.rating && <p className="text-sm text-danger">{fieldText(t, errors.rating)}</p>}
        </fieldset>
        <TextArea label={t('rev.comment')} name="comment" optional maxLength={1000} defaultValue={review?.comment ?? ''} error={errors.comment} />
        <Button type="submit" pending={pending} className="justify-self-start">{t('rev.submit')}</Button>
      </form>
    </section>
  );
}

export function ComplaintButton({ bookingId }: { bookingId: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const { submit, pending, errors } = useSubmit();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="ghost" className="-ml-5" onClick={() => setOpen(true)}>{t('cmp.report')}</Button>
      <Dialog open={open} onOpenChange={setOpen} title={t('cmp.report')} description={t('cmp.lead')}>
        <form method="post" noValidate className="grid gap-5" onSubmit={(e) => submit({ method: 'POST', path: `/bookings/${bookingId}/complaint`, body: formValues(e), success: t('cmp.sent'),
          onSuccess: () => { setOpen(false); router.refresh(); } })}>
          <TextArea label={t('cmp.body')} name="body" maxLength={2000} error={errors.body} />
          <Button type="submit" pending={pending} className="justify-self-start">{t('cmp.send')}</Button>
        </form>
      </Dialog>
    </>
  );
}
