import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { anon, barber, join, person, pool, salonFor, sql, type Person } from './helpers';

afterAll(() => pool.end());
const PHONE = { phone: '' };
let n = 0;
const customer = (name = 'Customer') => person(name, { ...PHONE, phone: `+88017${String(Date.now() % 1e6).padStart(6, '0')}${String(n++ % 100).padStart(2, '0')}` });

/** A salon that opened an hour ago and closes in 22 hours, so tests pass at any time of day. */
async function openSalon(owner: Person, barbers = 1, minutes = 30) {
  const id = await salonFor(owner);
  await sql(`update business_hours set opens_at = ((now() at time zone 'Asia/Dhaka') - interval '1 hour')::time(0),
             closes_at = ((now() at time zone 'Asia/Dhaka') - interval '2 hours')::time(0) where salon_id = $1`, [id]);
  const chairs = await Promise.all(Array.from({ length: barbers }, () => barber(id)));
  const [service] = await sql<{ id: string }>(`insert into services (salon_id, name, price_bdt, duration_minutes) values ($1, 'Haircut', 250, $2) returning id`, [id, minutes]);
  const [{ d }] = await sql<{ d: string }>(`select salon_business_date($1)::text as d`, [id]) as [{ d: string }];
  return { id, chairs, service: service!.id, today: d };
}
type Open = Awaited<ReturnType<typeof openSalon>>;
const serial = (who: Person, s: Open, extra: Record<string, unknown> = {}) =>
  who.db.rpc('create_booking', { p_key: randomUUID(), p_salon_id: s.id, p_service_ids: [s.service], p_mode: 'live_serial', ...extra });
const appointment = (who: Person, s: Open, date: string, at: string, extra: Record<string, unknown> = {}) =>
  who.db.rpc('create_booking', { p_key: randomUUID(), p_salon_id: s.id, p_service_ids: [s.service], p_mode: 'appointment', p_date: date, p_starts_at: at, ...extra });
const slots = async (s: Open, date: string, barberId?: string) =>
  ((await anon().rpc('get_available_slots', { p_salon_id: s.id, p_service_ids: [s.service], p_date: date, p_barber_id: barberId })).data ?? []).map((r) => new Date(r.starts_at).toISOString());
const plus = (date: string, days: number) => new Date(Date.parse(date) + days * 864e5).toISOString().slice(0, 10);
const ticket = async (who: Person, id: string) => (await who.db.rpc('get_ticket', { p_booking_id: id }).single()).data!;
const minutesFromNow = (iso: string) => (Date.parse(iso) - Date.now()) / 60_000;

describe('live serials', () => {
  let owner: Person, people: Person[];
  beforeAll(async () => { owner = await customer('Owner'); people = await Promise.all(Array.from({ length: 20 }, () => customer())); });

  it('60 simultaneous requests on two barbers get gap-free, unique numbers, shared evenly', async () => {
    const s = await openSalon(owner, 2, 10);
    const results = await Promise.all(Array.from({ length: 60 }, (_, i) => serial(people[i % 20]!, s)));
    expect(results.filter((r) => r.error)).toEqual([]);
    const rows = await sql<{ barber_id: string; serials: number[] }>(
      `select q.barber_id, array_agg(t.serial_number order by t.serial_number) as serials from queue_tickets t join queues q on q.id = t.queue_id where q.salon_id = $1 group by 1`, [s.id]);
    expect(rows).toHaveLength(2);
    for (const r of rows) expect(r.serials).toEqual(Array.from({ length: 30 }, (_, i) => i + 1));
  });
  it('a double tap books once, and one person stops at five', async () => {
    const s = await openSalon(owner);
    const key = randomUUID();
    const twice = await Promise.all([1, 2, 3].map(() => serial(people[0]!, s, { p_key: key })));
    expect(new Set(twice.map((r) => r.data)).size).toBe(1);
    const more = await Promise.all(Array.from({ length: 8 }, () => serial(people[0]!, s, { p_guest_name: 'Family member' })));
    expect(more.filter((r) => !r.error)).toHaveLength(4);
    expect(new Set(more.flatMap((r) => (r.error ? [r.error.message] : [])))).toEqual(new Set(['too_many_active']));
  });
  it('cancelling keeps every other number and moves people up', async () => {
    const s = await openSalon(owner);
    const [first, second, third] = [await serial(people[1]!, s), await serial(people[2]!, s), await serial(people[3]!, s)].map((r) => r.data!);
    expect(await ticket(people[3]!, third!)).toMatchObject({ serial_number: 3, ahead: 2 });
    expect((await people[2]!.db.rpc('cancel_booking', { p_booking_id: second! })).error).toBeNull();
    expect(await ticket(people[3]!, third!)).toMatchObject({ serial_number: 3, ahead: 1, status: 'waiting' });
    expect((await ticket(people[4]!, (await serial(people[4]!, s)).data!)).serial_number).toBe(4);
    expect(first).toBeTruthy();
  });
  it('expected time follows the customer in the chair and steps around a reserved appointment', async () => {
    const s = await openSalon(owner);
    const a = (await serial(people[1]!, s)).data!;
    const b = (await serial(people[2]!, s)).data!;
    expect(minutesFromNow((await ticket(people[2]!, b)).expected_at)).toBeCloseTo(30, 0);
    await owner.db.rpc('set_booking_status', { p_booking_id: a, p_status: 'in_service' });
    await sql(`update bookings set started_at = now() - interval '20 minutes' where id = $1`, [a]);
    const waiting = await ticket(people[2]!, b);
    expect(waiting).toMatchObject({ now_serving: 1, ahead: 1 });
    expect(minutesFromNow(waiting.expected_at)).toBeCloseTo(10, 0);
    // An appointment from +20 to +50 leaves too small a gap, so serial 2 starts after it.
    await sql(`with k as (insert into bookings (salon_id, barber_id, mode, status, business_date, customer_name, total_bdt, duration_minutes)
                 values ($1, $2, 'appointment', 'confirmed', $3, 'X', 0, 30) returning id)
               insert into appointment_slots (salon_id, barber_id, booking_id, starts_at, ends_at)
               select $1, $2, id, now() + interval '20 minutes', now() + interval '50 minutes' from k`, [s.id, s.chairs[0], s.today]);
    expect(minutesFromNow((await ticket(people[2]!, b)).expected_at)).toBeCloseTo(50, 0);
  });
  it('refuses when paused, when the day is full, on a holiday, and without a phone number', async () => {
    const s = await openSalon(owner, 1, 480);
    await owner.db.rpc('set_queue_paused', { p_barber_id: s.chairs[0]!, p_paused: true });
    expect((await serial(people[5]!, s)).error?.message).toBe('serial_unavailable');
    await owner.db.rpc('set_queue_paused', { p_barber_id: s.chairs[0]!, p_paused: false });
    expect((await serial(people[5]!, s)).error).toBeNull();
    expect((await serial(people[6]!, s)).error).toBeNull();
    expect((await serial(people[7]!, s)).error?.message).toBe('serial_unavailable'); // 3 × 8 hours do not fit in 22
    const holiday = await openSalon(owner);
    expect((await owner.db.from('salon_closures').insert({ salon_id: holiday.id, closed_on: holiday.today })).error).toBeNull();
    expect((await serial(people[5]!, holiday)).error).not.toBeNull();
    expect((await serial(await person('NoPhone'), await openSalon(owner))).error?.message).toBe('phone_required');
  });
});

describe('appointments', () => {
  let owner: Person, a: Person, b: Person, s: Open, tomorrow: string;
  beforeAll(async () => {
    [owner, a, b] = await Promise.all([customer('Owner'), customer('A'), customer('B')]);
    s = await openSalon(owner);
    tomorrow = plus(s.today, 1);
    await sql(`update business_hours set opens_at = '18:00', closes_at = '02:00' where salon_id = $1 and weekday = extract(dow from $2::date)`, [s.id, plus(tomorrow, 1)]);
  });

  it('offers times past midnight on the evening they belong to, and stops so the last one finishes by closing', async () => {
    const date = plus(tomorrow, 1);
    const list = await slots(s, date);
    const utc = (d: string, t: string) => new Date(`${d}T${t}:00+06:00`).toISOString();
    expect(list[0]).toBe(utc(date, '18:00'));
    expect(list.at(-1)).toBe(utc(plus(date, 1), '01:30'));
    expect(list).toHaveLength(31);
    const booked = await appointment(a, s, date, utc(plus(date, 1), '00:30'));
    expect(booked.error).toBeNull();
    expect((await a.db.from('bookings').select('business_date').eq('id', booked.data!).single()).data).toEqual({ business_date: date });
    const after = await slots(s, date);
    for (const t of ['00:15', '00:30', '00:45']) expect(after).not.toContain(utc(plus(date, 1), t));
    expect(after).toContain(utc(plus(date, 1), '01:00'));
  });
  it('20 people racing for one time: one wins, the rest hear why', async () => {
    const at = (await slots(s, tomorrow))[4]!;
    const racers = await Promise.all(Array.from({ length: 20 }, () => customer()));
    const results = await Promise.all(racers.map((r) => appointment(r, s, tomorrow, at)));
    expect(results.filter((r) => !r.error)).toHaveLength(1);
    expect(new Set(results.flatMap((r) => (r.error ? [r.error.message] : [])))).toEqual(new Set(['slot_taken']));
  });
  it('refuses invented times, the past and far-off days', async () => {
    const real = (await slots(s, tomorrow))[0]!;
    expect((await appointment(a, s, tomorrow, new Date(Date.parse(real) + 7 * 60_000).toISOString())).error?.message).toBe('slot_taken');
    expect((await appointment(a, s, plus(s.today, -2), real)).error?.message).toBe('slot_taken');
    expect(await slots(s, plus(s.today, 31))).toEqual([]);
  });
  it('reschedules, frees the old time, and keeps it when the new time is taken', async () => {
    const list = await slots(s, tomorrow);
    const [from, taken] = [list[10]!, list[20]!];
    const mine = (await appointment(a, s, tomorrow, from)).data!;
    expect((await appointment(b, s, tomorrow, taken)).error).toBeNull();
    expect((await a.db.rpc('reschedule_booking', { p_booking_id: mine, p_date: tomorrow, p_starts_at: taken })).error?.message).toBe('slot_taken');
    expect(await slots(s, tomorrow)).not.toContain(from);
    const nudge = new Date(Date.parse(from) + 15 * 60_000).toISOString(); // overlaps its own old time
    expect((await a.db.rpc('reschedule_booking', { p_booking_id: mine, p_date: tomorrow, p_starts_at: nudge })).error).toBeNull();
    expect((await b.db.rpc('reschedule_booking', { p_booking_id: mine, p_date: tomorrow, p_starts_at: from })).error?.code).toBe('P0002');
    expect((await a.db.rpc('cancel_booking', { p_booking_id: mine })).error).toBeNull();
    expect(await slots(s, tomorrow)).toContain(nudge);
    expect((await a.db.rpc('cancel_booking', { p_booking_id: mine })).error?.message).toBe('booking_locked');
  });
  it('waits for the salon when manual confirmation is on', async () => {
    const m = await openSalon(owner);
    await owner.db.from('salons').update({ auto_confirm_appointments: false }).eq('id', m.id);
    const id = (await appointment(a, m, plus(m.today, 1), (await slots(m, plus(m.today, 1)))[0]!)).data!;
    const status = async () => (await a.db.from('bookings').select('status').eq('id', id).single()).data!.status;
    expect(await status()).toBe('pending');
    expect((await a.db.rpc('set_booking_status', { p_booking_id: id, p_status: 'confirmed' })).error?.code).toBe('42501');
    expect((await owner.db.rpc('set_booking_status', { p_booking_id: id, p_status: 'confirmed' })).error).toBeNull();
    expect(await status()).toBe('confirmed');
  });
  it("today's appointments start after the live queue", async () => {
    const q = await openSalon(owner, 1, 60);
    for (const p of [a, b]) await serial(p, q);
    expect(minutesFromNow((await slots(q, q.today))[0]!)).toBeGreaterThanOrEqual(119);
  });
});

describe('barbers', () => {
  let owner: Person, a: Person, s: Open, day: string;
  const save = (p: Person, id: string | null, extra: Record<string, unknown> = {}) => p.db.rpc('save_barber', {
    p_salon_id: s.id, p_barber_id: id as string, p_display_name: 'Rahim', p_bio: '', p_profile_id: null as unknown as string, p_service_ids: [], p_shifts: [], ...extra });
  beforeAll(async () => {
    [owner, a] = await Promise.all([customer('Owner'), customer('A')]);
    s = await openSalon(owner);
    day = plus(s.today, 2);
    await sql(`update business_hours set opens_at = '10:00', closes_at = '01:00' where salon_id = $1`, [s.id]);
  });
  const weekday = (d: string) => new Date(d).getUTCDay();
  const local = (iso: string) => new Date(Date.parse(iso) + 6 * 36e5).toISOString().slice(11, 16);

  it('respects shifts, breaks, services and days off', async () => {
    const shift = { weekday: weekday(day), starts_at: '16:00', ends_at: '00:00', break_start: '19:00', break_end: '20:00' };
    const id = (await save(owner, s.chairs[0]!, { p_shifts: [shift] })).data!;
    const times = (await slots(s, day, id)).map(local);
    expect(times[0]).toBe('16:00');
    expect(times).toContain('18:30');
    expect(times).not.toContain('18:45');
    expect(times).not.toContain('19:30');
    expect(times).toContain('20:00');
    expect(times.at(-1)).toBe('23:30');
    expect(await slots(s, plus(day, 1), id)).toEqual([]); // no shift that day
    const [other] = await sql<{ id: string }>(`insert into services (salon_id, name, price_bdt, duration_minutes) values ($1, 'Facial', 500, 45) returning id`, [s.id]);
    await save(owner, id, { p_service_ids: [other!.id], p_shifts: [shift] });
    expect(await slots(s, day, id)).toEqual([]);
    await save(owner, id);
    expect((await owner.db.from('barber_time_off').insert({ salon_id: s.id, barber_id: id, off_on: day })).error).toBeNull();
    expect(await slots(s, day, id)).toEqual([]);
  });
  it('a break after midnight in a night shift is honoured', async () => {
    const id = (await save(owner, null, { p_shifts: [{ weekday: weekday(day), starts_at: '20:00', ends_at: '03:00', break_start: '00:00', break_end: '00:30' }] })).data!;
    const times = (await slots(s, day, id)).map(local);
    expect(times[0]).toBe('20:00');
    expect(times.at(-1)).toBe('00:30'); // the salon closes at 01:00 even though the shift is longer
    expect(times).not.toContain('23:45');
    expect((await save(owner, null, { p_shifts: [{ weekday: 1, starts_at: '10:00', ends_at: '18:00', break_start: '19:00', break_end: '20:00' }] })).error?.code).toBe('23514');
  });
  it('cannot disappear while customers are booked', async () => {
    const date = plus(day, 2);
    const id = (await save(owner, null)).data!;
    const k = (await appointment(a, s, date, (await slots(s, date, id))[0]!, { p_barber_id: id })).data!;
    expect((await owner.db.from('barbers').update({ is_active: false }).eq('id', id)).error?.message).toBe('has_bookings');
    expect((await owner.db.from('barber_time_off').insert({ salon_id: s.id, barber_id: id, off_on: date })).error?.message).toBe('has_bookings');
    expect((await owner.db.from('salon_closures').insert({ salon_id: s.id, closed_on: date })).error?.message).toBe('has_bookings');
    await owner.db.rpc('cancel_booking', { p_booking_id: k, p_reason: 'Closed' });
    expect((await owner.db.from('salon_closures').insert({ salon_id: s.id, closed_on: date })).error).toBeNull();
  });
  it('only managers save barbers, and only from their own salon', async () => {
    expect((await save(a, null)).error?.code).toBe('42501');
    expect((await save(owner, null, { p_profile_id: a.id })).error?.message).toBe('not_a_member');
    const foreign = await openSalon(await customer('Other'));
    expect((await save(owner, foreign.chairs[0]!)).error?.code).toBe('P0002');
    expect((await save(owner, null, { p_service_ids: [foreign.service] })).error?.code).toBe('23503');
  });
});

describe('who may do what to a booking', () => {
  it('a barber runs only their own chair, a stranger sees nothing', async () => {
    const [owner, staff, a, stranger] = await Promise.all([customer('Owner'), customer('Barber'), customer('A'), customer('Stranger')]);
    const s = await openSalon(owner, 1);
    await join(owner, s.id, staff, 'barber');
    const own = await barber(s.id, staff.id);
    const mine = (await serial(a, s, { p_barber_id: own })).data!;
    const next = (await serial(a, s, { p_barber_id: own })).data!;
    const other = (await serial(a, s, { p_barber_id: s.chairs[0] })).data!;
    const set = (p: Person, id: string, status: 'in_service' | 'completed' | 'no_show') => p.db.rpc('set_booking_status', { p_booking_id: id, p_status: status });
    expect((await set(staff, other, 'in_service')).error?.code).toBe('P0002');
    expect((await set(a, mine, 'completed')).error?.code).toBe('42501');
    expect((await set(staff, mine, 'in_service')).error).toBeNull();
    expect((await set(staff, next, 'in_service')).error?.message).toBe('chair_busy');
    expect((await a.db.rpc('cancel_booking', { p_booking_id: mine })).error?.message).toBe('booking_locked');
    expect((await set(staff, mine, 'completed')).error).toBeNull();
    expect((await set(staff, mine, 'completed')).error?.message).toBe('invalid_transition');
    expect((await staff.db.rpc('cancel_booking', { p_booking_id: next })).error?.code).toBe('42501');
    expect((await set(staff, next, 'no_show')).error).toBeNull();
    expect((await stranger.db.rpc('get_ticket', { p_booking_id: other })).data).toEqual([]);
    expect((await stranger.db.rpc('cancel_booking', { p_booking_id: other })).error?.code).toBe('P0002');
    const events = await sql<{ event: string }>(`select e.event from queue_events e join queue_tickets t on t.id = e.ticket_id where t.booking_id in ($1, $2) order by e.id`, [mine, next]);
    expect(events.map((e) => e.event)).toEqual(['issued', 'issued', 'started', 'completed', 'skipped']);
  });
  it('visitors can look but not book, and unverified salons cannot be booked', async () => {
    const owner = await customer('Owner');
    const s = await openSalon(owner);
    expect((await anon().rpc('get_barber_options', { p_salon_id: s.id, p_service_ids: [s.service] })).data).toHaveLength(1);
    expect((await anon().rpc('create_booking', { p_key: randomUUID(), p_salon_id: s.id, p_service_ids: [s.service], p_mode: 'live_serial' })).error?.code).toBe('42501');
    await sql(`update salons set status = 'suspended' where id = $1`, [s.id]);
    expect((await serial(owner, s)).error?.code).toBe('P0002');
    expect((await anon().rpc('get_available_slots', { p_salon_id: s.id, p_service_ids: [s.service], p_date: s.today })).error?.code).toBe('P0002');
  });
});

describe('finding a salon', () => {
  it('matches names, areas and services, filters, sorts by distance, and treats symbols as plain text', async () => {
    const owner = await customer('Owner');
    const [near, far] = [await openSalon(owner), await openSalon(owner)];
    const tag = `Zed${Date.now()}`;
    await sql(`update salons set name = $2, area = 'Banani', latitude = 23.794, longitude = 90.405 where id = $1`, [near.id, `${tag} One 50%`]);
    await sql(`update salons set name = $2, audience = 'women', latitude = 22.357, longitude = 91.783 where id = $1`, [far.id, `${tag} Two`]);
    const find = async (args: Record<string, unknown>) => (await anon().rpc('search_salons', args)).data ?? [];
    expect((await find({ p_query: tag.toLowerCase(), p_lat: 22.36, p_lng: 91.78 })).map((r) => r.id)).toEqual([far.id, near.id]);
    expect((await find({ p_query: tag, p_lat: 23.794, p_lng: 90.405 }))[1]!.distance_km).toBeCloseTo(212, -1);
    expect((await find({ p_query: tag })).map((r) => r.distance_km)).toEqual([null, null]);
    await sql(`update salons set latitude = null, longitude = null where id = $1`, [near.id]);
    expect((await find({ p_query: tag, p_lat: 23.794, p_lng: 90.405 })).map((r) => [r.id, r.distance_km === null])).toEqual([[far.id, false], [near.id, true]]);
    expect((await find({ p_query: tag, p_audience: 'men' })).map((r) => r.id)).toEqual([near.id]);
    expect((await find({ p_query: 'one 50%' })).map((r) => r.id)).toContain(near.id);
    expect(await find({ p_query: `${tag}%Two` })).toEqual([]);
    expect((await find({ p_query: tag, p_open_now: true }))[0]).toMatchObject({ is_open: true, min_price: 250 });
    await sql(`update salons set status = 'suspended' where id = $1`, [near.id]);
    expect(await find({ p_query: `${tag} One` })).toEqual([]);
  });
});

it('photos: only a salon\'s own managers may add them', async () => {
  const [owner, other] = await Promise.all([customer('Owner'), customer('Other')]);
  const id = await salonFor(owner);
  const add = async (p: Person) => {
    const c = await pool.connect();
    try {
      await c.query('begin');
      await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: p.id, role: 'authenticated' })]);
      await c.query('set local role authenticated');
      await c.query(`insert into storage.objects (bucket_id, name) values ('salon-photos', $1)`, [`${id}/${randomUUID()}.jpg`]);
    } finally { await c.query('rollback'); c.release(); }
  };
  await add(owner);
  await expect(add(other)).rejects.toMatchObject({ code: '42501' });
});
