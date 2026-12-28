import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { barber, booking, person, pool, salonArgs, salonFor, service, sql, type Person } from './helpers';

let owner: Person, customer: Person, salon: string, chair: string;
beforeAll(async () => {
  [owner, customer] = await Promise.all([person('Owner'), person('Customer')]);
  salon = await salonFor(owner);
  chair = await barber(salon);
});
afterAll(() => pool.end());

const settle = async (jobs: Promise<unknown>[]) => {
  const results = await Promise.allSettled(jobs);
  return { won: results.filter((r) => r.status === 'fulfilled').length, codes: new Set(results.flatMap((r) => (r.status === 'rejected' ? [r.reason.code] : []))) };
};

describe('simultaneous requests', () => {
  it('25 people racing for one appointment: one wins', async () => {
    const ids = await Promise.all(Array.from({ length: 25 }, () => booking(salon, chair, null)));
    const { won, codes } = await settle(ids.map((id, i) => sql(
      `insert into appointment_slots (salon_id, barber_id, booking_id, starts_at, ends_at)
       values ($1, $2, $3, timestamptz '2027-01-10 11:00+06' + make_interval(mins => $4), timestamptz '2027-01-10 11:30+06' + make_interval(mins => $4))`,
      [salon, chair, id, i % 20])));
    expect(won).toBe(1);
    // Under contention PostgreSQL reports either the overlap or a deadlock it broke; both refuse the loser.
    expect([...codes].every((c) => c === '23P01' || c === '40P01')).toBe(true);
  });
  it('back-to-back appointments are allowed, and a released slot can be reused', async () => {
    const slot = async (from: string, to: string) => sql(
      `insert into appointment_slots (salon_id, barber_id, booking_id, starts_at, ends_at) values ($1, $2, $3, $4, $5)`,
      [salon, chair, await booking(salon, chair, null), `2027-01-10 ${from}+06`, `2027-01-10 ${to}+06`]);
    await slot('14:00', '14:30');
    await slot('14:30', '15:00');
    await expect(slot('14:15', '14:45')).rejects.toMatchObject({ code: '23P01' });
    await sql(`update appointment_slots set is_active = false where barber_id = $1 and starts_at in ('2027-01-10 14:00+06', '2027-01-10 14:30+06')`, [chair]);
    await slot('14:15', '14:45');
  });
  it('one customer cannot hold two active bookings at a salon on one day', async () => {
    const { won, codes } = await settle(Array.from({ length: 10 }, () => booking(salon, chair, customer.id)));
    expect(won).toBe(1);
    expect(codes).toEqual(new Set(['23505']));
  });
  it('a queue refuses duplicate serials and a second customer in the chair', async () => {
    const [queue] = await sql<{ id: string }>(`insert into queues (salon_id, barber_id, business_date) values ($1, $2, '2027-01-10') returning id`, [salon, chair]);
    const ticket = async (serial: number, status = 'waiting') => sql(
      `insert into queue_tickets (salon_id, queue_id, booking_id, serial_number, status) values ($1, $2, $3, $4, $5)`,
      [salon, queue!.id, await booking(salon, chair, null), serial, status]);
    await ticket(1, 'serving');
    await expect(ticket(1)).rejects.toMatchObject({ code: '23505' });
    await expect(ticket(2, 'serving')).rejects.toMatchObject({ code: '23505' });
  });
  it('parallel sign-ups cannot pass the limit of three unverified salons', async () => {
    const p = await person('Eager');
    const results = await Promise.all(Array.from({ length: 8 }, () => p.db.rpc('register_salon', salonArgs())));
    expect(results.filter((r) => !r.error)).toHaveLength(3);
    expect(new Set(results.flatMap((r) => (r.error ? [r.error.message] : [])))).toEqual(new Set(['too_many_pending_salons']));
  });
  it('the rate limiter counts exactly under load', async () => {
    const key = `load-${Date.now()}`;
    const results = await Promise.all(Array.from({ length: 30 }, () => service().rpc('consume_rate_limit', { p_key: key, p_max: 12, p_window_seconds: 60 })));
    expect(results.filter((r) => r.data === true)).toHaveLength(12);
  });
});

describe('records that must stay truthful', () => {
  it('a gateway payment cannot be marked paid without verification', async () => {
    const id = await booking(salon, chair, null);
    const pay = (method: string, ref: string | null, verified: string | null) => sql(
      `insert into payments (salon_id, booking_id, method, status, amount_bdt, gateway_ref, verified_at) values ($1, $2, $3, 'paid', 250, $4, $5)`,
      [salon, id, method, ref, verified]);
    await expect(pay('bkash', null, null)).rejects.toMatchObject({ code: '23514' });
    await expect(pay('bkash', 'TX1', null)).rejects.toMatchObject({ code: '23514' });
    await pay('bkash', `TX-${id}`, new Date().toISOString());
    await expect(pay('bkash', `TX-${id}`, new Date().toISOString())).rejects.toMatchObject({ code: '23505' });
    await pay('cash', null, null);
  });
  it('bad sign-up metadata still creates a usable profile', async () => {
    const p = await person('x', { full_name: '', phone: 'not-a-phone' });
    const { data } = await p.db.from('profiles').select('full_name, phone').single();
    expect(data!.phone).toBeNull();
    expect(data!.full_name.length).toBeGreaterThanOrEqual(2);
  });
  it('salon names in Bangla get a valid address', async () => {
    const { data, error } = await (await person('BanglaOwner')).db.rpc('register_salon', salonArgs('শাপলা সেলুন'));
    expect(error).toBeNull();
    expect(data!.slug).toMatch(/^[a-z0-9]{6}$/);
  });
  it('the price change is logged with old and new values', async () => {
    const { data } = await owner.db.from('services').insert({ salon_id: salon, name: 'Shave', price_bdt: 100, duration_minutes: 15 }).select('id').single();
    await owner.db.from('services').update({ price_bdt: 120 }).eq('id', data!.id);
    expect((await owner.db.from('audit_logs').select('changes').eq('entity_id', data!.id).eq('action', 'update')).data).toEqual([{ changes: { price_bdt: [100, 120] } }]);
  });
  it('all 8 divisions and 64 districts are present', async () => {
    expect(await sql('select count(*)::int as n, count(distinct division_id)::int as d from districts')).toEqual([{ n: 64, d: 8 }]);
  });
});
