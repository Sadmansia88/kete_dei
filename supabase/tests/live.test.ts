import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { anon, appointment, barber, customer, join, openSalon, plus, pool, serial, service, slots, sql, ticket, type Open, type Person } from './helpers';

afterAll(() => pool.end());
let owner: Person, people: Person[], outsider: Person;
beforeAll(async () => {
  [owner, outsider] = await Promise.all([customer('Owner'), customer('Outsider')]);
  people = await Promise.all(Array.from({ length: 6 }, (_, i) => customer(`Customer ${i}`)));
});
const kinds = async (p: Person, salon: string) => ((await p.db.from('notifications').select('kind').eq('salon_id', salon).order('created_at')).data ?? []).map((n) => n.kind);
const call = (p: Person, chair: string) => p.db.rpc('call_next', { p_barber_id: chair });
const walkIn = (p: Person, s: Open, extra: Record<string, unknown> = {}) =>
  p.db.rpc('add_walk_in', { p_key: randomUUID(), p_salon_id: s.id, p_service_ids: [s.service], p_name: 'Walk-in guest', ...extra });
const status = async (id: string) => (await sql<{ status: string }>('select status from bookings where id = $1', [id]))[0]!.status;

describe('calling', () => {
  it('calls in order, tells that customer, warns those close behind once, and stops when empty', async () => {
    const s = await openSalon(owner);
    const chair = s.chairs[0]!;
    const ids: string[] = [];
    for (const p of people.slice(0, 5)) ids.push((await serial(p, s)).data!);
    expect(await kinds(owner, s.id)).toEqual(Array(5).fill('booking_new'));
    expect((await call(owner, chair)).data).toBe(ids[0]);
    expect(await ticket(people[0]!, ids[0]!)).toMatchObject({ status: 'called' });
    expect(await kinds(people[0]!, s.id)).toEqual(['turn_called']);
    expect(await kinds(people[3]!, s.id)).toEqual([]);
    await owner.db.rpc('set_booking_status', { p_booking_id: ids[0]!, p_status: 'in_service' });
    expect(await kinds(people[3]!, s.id)).toEqual([]); // three ahead: one in the chair, two waiting
    await owner.db.rpc('set_booking_status', { p_booking_id: ids[0]!, p_status: 'completed' });
    expect(await kinds(people[3]!, s.id)).toEqual(['turn_near']);
    expect(await kinds(people[4]!, s.id)).toEqual([]);
    expect(await kinds(people[1]!, s.id)).toEqual([]); // joined a queue that was already short
    for (const id of ids.slice(1)) await people[ids.indexOf(id)]!.db.rpc('cancel_booking', { p_booking_id: id });
    expect(await kinds(people[3]!, s.id)).toEqual(['turn_near']);
    expect((await call(owner, chair)).error?.message).toBe('queue_empty');
  });
  it('ten people pressing at once call one customer; pressing later calls the same one again', async () => {
    const s = await openSalon(owner);
    const first = (await serial(people[0]!, s)).data!;
    await serial(people[1]!, s);
    const all = await Promise.all(Array.from({ length: 10 }, () => call(owner, s.chairs[0]!)));
    expect(new Set(all.map((r) => r.data))).toEqual(new Set([first]));
    expect(await kinds(people[0]!, s.id)).toEqual(['turn_called']);
    await sql(`update queue_tickets set called_at = now() - interval '1 minute' where booking_id = $1`, [first]);
    expect((await call(owner, s.chairs[0]!)).data).toBe(first);
    expect(await kinds(people[0]!, s.id)).toEqual(['turn_called', 'turn_called']);
  });
  it('someone who missed their turn can come back with the same number, next in line', async () => {
    const s = await openSalon(owner);
    const [a, b] = [(await serial(people[0]!, s)).data!, (await serial(people[1]!, s)).data!];
    const set = (id: string, to: 'no_show' | 'confirmed') => owner.db.rpc('set_booking_status', { p_booking_id: id, p_status: to });
    await call(owner, s.chairs[0]!);
    await set(a, 'no_show');
    expect((await call(owner, s.chairs[0]!)).data).toBe(b);
    await set(b, 'no_show');
    expect((await set(a, 'confirmed')).error).toBeNull();
    expect(await ticket(people[0]!, a)).toMatchObject({ serial_number: 1, status: 'waiting', ahead: 0 });
    expect((await call(owner, s.chairs[0]!)).data).toBe(a);
    const events = await sql<{ event: string }>(`select e.event from queue_events e join queue_tickets t on t.id = e.ticket_id where t.booking_id = $1 order by e.id`, [a]);
    expect(events.map((e) => e.event)).toEqual(['issued', 'called', 'skipped', 'returned', 'called']);
  });
  it('a barber calls only their own queue and strangers call none', async () => {
    const s = await openSalon(owner);
    const staff = await customer('Barber');
    await join(owner, s.id, staff, 'barber');
    const own = await barber(s.id, staff.id);
    await serial(people[0]!, s, { p_barber_id: own });
    await serial(people[1]!, s, { p_barber_id: s.chairs[0] });
    expect(await kinds(staff, s.id)).toEqual(['booking_new']);
    expect((await call(staff, own)).error).toBeNull();
    for (const p of [staff, outsider, people[1]!]) expect((await call(p, s.chairs[0]!)).error?.code).toBe('P0002');
  });
});

describe('walk-ins', () => {
  it('join the online queue, even while online serials are paused, and once per key', async () => {
    const s = await openSalon(owner);
    await serial(people[0]!, s);
    await owner.db.rpc('set_queue_paused', { p_barber_id: s.chairs[0]!, p_paused: true });
    const key = randomUUID();
    const twice = await Promise.all([walkIn(owner, s, { p_key: key }), walkIn(owner, s, { p_key: key, p_phone: null })]);
    expect(twice[0].data).toBeTruthy();
    expect(twice[1].data).toBe(twice[0].data);
    const [row] = await sql(`select b.source, b.customer_id, t.serial_number from bookings b join queue_tickets t on t.booking_id = b.id where b.id = $1`, [twice[0].data]);
    expect(row).toEqual({ source: 'walk_in', customer_id: null, serial_number: 2 });
  });
  it('online and walk-in serials together still never clash', async () => {
    const s = await openSalon(owner, 1, 5);
    const made = await Promise.all(Array.from({ length: 30 }, (_, i) => (i % 2 ? walkIn(owner, s) : serial(people[i % 6]!, s))));
    expect(made.filter((r) => r.error)).toEqual([]);
    const [row] = await sql<{ n: number[] }>(`select array_agg(serial_number order by serial_number) as n from queue_tickets t join queues q on q.id = t.queue_id where q.salon_id = $1`, [s.id]);
    expect(row!.n).toEqual(Array.from({ length: 30 }, (_, i) => i + 1));
  });
  it('only staff can add them', async () => {
    const s = await openSalon(owner);
    for (const p of [outsider, people[0]!]) expect((await walkIn(p, s)).error?.code).toBe('42501');
  });
});

describe('who can listen', () => {
  const listen = async (p: Person, topic: string) => {
    const c = await pool.connect();
    try {
      await c.query('begin');
      await c.query(`insert into realtime.messages (topic, extension, event, payload) values ($1, 'broadcast', 'changed', '{}')`, [topic]);
      await c.query(`select set_config('request.jwt.claims', $1, true), set_config('realtime.topic', $2, true)`, [JSON.stringify({ sub: p.id, role: 'authenticated' }), topic]);
      await c.query('set local role authenticated');
      return (await c.query('select 1 from realtime.messages where topic = $1', [topic])).rowCount! > 0;
    } finally { await c.query('rollback'); c.release(); }
  };
  it('staff and booked customers hear the salon, others do not, and notices are personal', async () => {
    const s = await openSalon(owner);
    const mine = (await serial(people[0]!, s)).data!;
    const topic = `salon:${s.id}`;
    expect(await listen(owner, topic)).toBe(true);
    expect(await listen(people[0]!, topic)).toBe(true);
    expect(await listen(outsider, topic)).toBe(false);
    await people[0]!.db.rpc('cancel_booking', { p_booking_id: mine });
    expect(await listen(people[0]!, topic)).toBe(false);
    expect(await listen(owner, `user:${owner.id}`)).toBe(true);
    expect(await listen(outsider, `user:${owner.id}`)).toBe(false);
    expect(await listen(owner, `salon:not-a-uuid`)).toBe(false);
  });
  it('messages carry no details, and one action sends one per topic', async () => {
    const s = await openSalon(owner);
    await sql(`delete from realtime.messages where topic = $1`, [`salon:${s.id}`]);
    await serial(people[0]!, s);
    expect(await sql(`select payload, private from realtime.messages where topic = $1`, [`salon:${s.id}`])).toEqual([{ payload: {}, private: true }]);
  });
});

describe('changing hours', () => {
  it('warns when appointments would be stranded, and saves when told to', async () => {
    const s = await openSalon(owner);
    const day = plus(s.today, 3);
    await appointment(people[0]!, s, day, (await slots(s, day))[2]!);
    const closed = Array.from({ length: 7 }, (_, weekday) => ({ weekday, is_closed: true, opens_at: null, closes_at: null }));
    const save = (force?: boolean) => owner.db.rpc('set_business_hours', { p_salon_id: s.id, p_hours: closed, p_force: force });
    expect((await save()).error).toMatchObject({ message: 'would_strand', details: '1' });
    expect(await slots(s, day)).not.toEqual([]); // nothing was saved
    expect((await save(true)).error).toBeNull();
    expect((await save()).error).toBeNull(); // already stranded: do not ask again
  });
});

describe('the clock', () => {
  it('reminds once, an hour before, and not someone who has just booked', async () => {
    const s = await openSalon(owner);
    const [a, b] = [(await appointment(people[0]!, s, s.today, (await slots(s, s.today))[1]!)).data!, (await appointment(people[1]!, s, s.today, (await slots(s, s.today))[6]!)).data!];
    await sql(`update appointment_slots set starts_at = now() + interval '50 minutes', ends_at = now() + interval '60 minutes' where booking_id = $1`, [a]);
    await sql('select private.send_reminders()');
    expect(await kinds(people[0]!, s.id)).not.toContain('appointment_soon');
    await sql(`update bookings set created_at = now() - interval '2 hours' where id in ($1, $2)`, [a, b]);
    await sql('select private.send_reminders()');
    await sql('select private.send_reminders()');
    expect((await kinds(people[0]!, s.id)).filter((k) => k === 'appointment_soon')).toHaveLength(1);
    expect(await kinds(people[1]!, s.id)).not.toContain('appointment_soon');
  });
  it('closes a finished day as "not recorded", which staff can settle later', async () => {
    const s = await openSalon(owner);
    const [old, today] = [(await serial(people[0]!, s)).data!, (await serial(people[1]!, s)).data!];
    await sql(`update bookings set business_date = $2 where id = $1`, [old, plus(s.today, -1)]);
    await sql('select private.close_past_days()');
    expect([await status(old), await status(today)]).toEqual(['unrecorded', 'confirmed']);
    expect((await outsider.db.rpc('set_booking_status', { p_booking_id: old, p_status: 'completed' })).error?.code).toBe('P0002');
    expect((await owner.db.rpc('set_booking_status', { p_booking_id: old, p_status: 'completed' })).error).toBeNull();
    expect(await sql('select status, finished_at from bookings where id = $1', [old])).toEqual([{ status: 'completed', finished_at: null }]);
  });
  it('asks the site to deliver only when it knows the address', async () => {
    await sql(`update notifications set pushed_at = now() where pushed_at is null`);
    await sql(`insert into private.settings values ('site_url', 'https://example.test') on conflict (key) do update set value = excluded.value`);
    await sql(`delete from net.calls`);
    await sql('select private.every_minute()');
    expect(await sql('select url from net.calls')).toEqual([]);
    await sql(`update notifications set pushed_at = null where id = (select id from notifications order by created_at desc limit 1)`);
    await sql('select private.every_minute()');
    expect(await sql('select url from net.calls')).toEqual([{ url: 'https://example.test/api/v1/push/deliver' }]);
    await sql(`delete from private.settings where key = 'site_url'`);
  });
});

describe('push', () => {
  const save = (p: Person, endpoint: string) => p.db.rpc('save_push_subscription', { p_endpoint: endpoint, p_p256dh: 'p'.repeat(87), p_auth: 'a'.repeat(22) });
  it('accepts only real push services, follows the browser to its new owner, and sends each notice once', async () => {
    for (const bad of ['http://fcm.googleapis.com/x', 'https://evil.example/x', 'https://fcm.googleapis.com.evil.example/x', 'https://169.254.169.254/latest', 'https://evil.example/.push.apple.com/'])
      expect((await save(people[0]!, bad)).error?.code).toBe('23514');
    const endpoint = `https://fcm.googleapis.com/fcm/send/${randomUUID()}`;
    expect((await save(outsider, endpoint)).error).toBeNull();
    expect((await save(people[0]!, endpoint)).error).toBeNull();
    const s = await openSalon(owner);
    await sql(`update notifications set pushed_at = now() where pushed_at is null`);
    await serial(people[0]!, s);
    await call(owner, s.chairs[0]!);
    const [x, y] = await Promise.all([service().rpc('claim_pushes'), service().rpc('claim_pushes')]);
    const sent = [...x.data!, ...y.data!].filter((r) => r.salon_id === s.id);
    expect(sent.map((r) => [r.kind, r.endpoint])).toEqual([['turn_called', endpoint]]);
    await outsider.db.rpc('delete_push_subscription', { p_endpoint: endpoint });
    expect(await sql('select 1 from push_subscriptions where endpoint = $1', [endpoint])).toHaveLength(1);
    await people[0]!.db.rpc('delete_push_subscription', { p_endpoint: endpoint });
    expect(await sql('select 1 from push_subscriptions where endpoint = $1', [endpoint])).toHaveLength(0);
  });
  it('keeps the first key pair, and shows it to the server alone', async () => {
    const made = await Promise.all(['a', 'b', 'c'].map((k) => service().rpc('push_keys', { p_public: k, p_private: k }).single()));
    expect(new Set(made.map((m) => m.data!.public_key)).size).toBe(1);
    for (const db of [anon(), owner.db]) {
      expect((await db.rpc('push_keys')).error?.code).toBe('42501');
      expect((await db.rpc('claim_pushes')).error?.code).toBe('42501');
      expect((await db.from('push_subscriptions').select('*')).error?.code).toBe('42501');
    }
    await sql(`delete from private.settings where key = 'push_keys'`);
  });
});
