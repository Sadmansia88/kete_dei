import type { BookingMode, BookingStatus } from '@ketedei/types';

const ACTIVE: BookingStatus[] = ['pending', 'confirmed', 'in_service'];
export const isActiveBooking = (status: BookingStatus) => ACTIVE.includes(status);

export type StaffStep = 'confirmed' | 'returned' | 'in_service' | 'completed' | 'no_show' | 'cancelled';

/** The buttons staff see. The database applies the same rules again. */
export function staffSteps(b: { status: BookingStatus; business_date: string; mode: BookingMode }, desk: boolean, today: string): StaffStep[] {
  if (b.status === 'unrecorded') return ['completed', 'no_show'];
  if (b.status === 'no_show') return b.mode === 'live_serial' && b.business_date === today ? ['returned'] : [];
  if (b.status === 'in_service') return ['completed'];
  if (b.status === 'pending') return desk ? ['confirmed', 'cancelled'] : [];
  if (b.status !== 'confirmed') return [];
  const steps: StaffStep[] = [];
  if (b.business_date === today) steps.push('in_service');
  if (b.business_date <= today) steps.push('no_show');
  if (desk) steps.push('cancelled');
  return steps;
}

/** An appointment can be changed until it starts; a serial can be cancelled until the service starts. */
export const customerCanChange = (b: { status: BookingStatus; starts_at: string | null }, now: Date) =>
  (b.status === 'pending' || b.status === 'confirmed') && (b.starts_at === null || new Date(b.starts_at) > now);

export const addDays = (date: string, days: number) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

export const directionsUrl = (lat: number, lng: number) => `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
