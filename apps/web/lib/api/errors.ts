import 'server-only';

export class ApiFailure extends Error {
  constructor(readonly code: string, readonly status: number, readonly fields?: Record<string, string>) {
    super(code);
  }
}

const RAISED: Record<string, number> = {
  last_owner: 409, too_many_pending_salons: 409, invalid_transition: 409, invitation_invalid: 409,
  service_unavailable: 409, too_long: 409, phone_required: 409, slot_taken: 409, serial_unavailable: 409, too_many_active: 409,
  payment_not_ready: 409, already_paid: 409, review_not_ready: 409, review_closed: 409, own_salon: 409, already_reported: 409, reason_required: 409,
  registrations_closed: 409, bad_range: 422,
  queue_empty: 409, would_strand: 409,
  booking_locked: 409, chair_busy: 409, has_bookings: 409, not_a_member: 409,
};
const UNIQUE: [string, string][] = [
  ['services_name_idx', 'service_name_taken'],
  ['salon_invitations_open_idx', 'already_invited'],
  ['profiles_phone_key', 'phone_taken'],
  ['barbers_salon_id_profile_id_key', 'member_linked'],
  ['salon_closures_salon_id_closed_on_key', 'already_added'],
  ['barber_time_off_barber_id_off_on_key', 'already_added'],
];
const AUTH: Record<string, [string, number]> = {
  invalid_credentials: ['bad_credentials', 401],
  email_not_confirmed: ['email_not_confirmed', 403],
  user_already_exists: ['signup_failed', 409],
  email_exists: ['signup_failed', 409],
  weak_password: ['weak_password', 422],
  same_password: ['same_password', 422],
  over_request_rate_limit: ['rate_limited', 429],
  over_email_send_rate_limit: ['rate_limited', 429],
};

/** Turns database and auth errors into stable codes, so internal messages never reach the client. */
export function toFailure(error: unknown): ApiFailure {
  if (error instanceof ApiFailure) return error;
  const { code = '', message = '' } = (error ?? {}) as { code?: string; message?: string };
  const auth = AUTH[code];
  if (auth) return new ApiFailure(...auth);
  if (code === 'P0001' && RAISED[message]) return new ApiFailure(message, RAISED[message]);
  if (code === '23505') {
    const match = UNIQUE.find(([constraint]) => message.includes(constraint));
    if (match) return new ApiFailure(match[1], 409);
  }
  if (code === '42501') return new ApiFailure('forbidden', 403);
  if (code === 'P0002') return new ApiFailure('not_found', 404);
  if (code === '23514' || code === '23503') return new ApiFailure('invalid_input', 422);
  return new ApiFailure('internal', 500);
}

type Result<T> = { data: T; error: unknown };

/** Unwraps a query, or throws. */
export function must<T>({ data, error }: Result<T>): NonNullable<T> {
  if (error) throw error;
  // RLS hides rows rather than refusing, so an update that matched nothing arrives here as null.
  if (data === null || data === undefined) throw new ApiFailure('not_found', 404);
  return data;
}
export function mustSucceed({ error }: { error: unknown }) {
  if (error) throw error;
}
