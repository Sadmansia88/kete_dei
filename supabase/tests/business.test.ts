import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { anon, customer, join, openSalon, plus, pool, salonArgs, serial, sql, superAdmin, type Open, type Person } from './helpers';

afterAll(async () => { await sql(`update platform_settings set registrations_open = true, notice = null`); await pool.end(); });
let owner: Person, admin: Person, desk: Person, chairOnly: Person, outsider: Person, people: Person[];
beforeAll(async () => {
  [owner, desk, chairOnly, outsider, admin] = await Promise.all([customer('Owner'), customer('Desk'), customer('Chair'), customer('Outsider'), superAdmin()]);
  people = await Promise.all(['Tanvir Ahmed', 'Rafiq Hasan', 'Mitu'].map((n) => customer(n)));
});
const move = (id: string, to: 'in_service' | 'completed' | 'no_show') => owner.db.rpc('set_booking_status', { p_booking_id: id, p_status: to });
async function served(who: Person, s: Open) {
  const id = (await serial(who, s)).data!;
  await move(id, 'in_service'); await move(id, 'completed');
  return id;
}
const pay = (who: Person, id: string, amount = 250, method: 'cash' | 'mobile' | 'bkash' = 'cash') => who.db.rpc('record_payment', { p_booking_id: id, p_amount: amount, p_method: method });
const review = (who: Person, id: string, rating = 5, comment = '') => who.db.rpc('submit_review', { p_booking_id: id, p_rating: rating, p_comment: comment });
type Report = { taken: number; taken_mobile: number; taken_before: number; completed: number; unpaid: number; unpaid_total: number; no_show: number; walk_in: number; days: { date: string; taken: number; completed: number }[]; barbers: { name: string; taken: number }[]; services: { name: string; times: number }[] };
const report = async (who: Person, s: Open, from = s.today, to = s.today) => who.db.rpc('salon_report', { p_salon_id: s.id, p_from: from, p_to: to });

describe('payments at the desk', () => {
  it('ten taps record one payment, only once the service has begun', async () => {
    const s = await openSalon(owner);
    const id = (await serial(people[0]!, s)).data!;
    expect((await pay(owner, id)).error?.message).toBe('payment_not_ready');
    await move(id, 'in_service'); await move(id, 'completed');
    const all = await Promise.all(Array.from({ length: 10 }, () => pay(owner, id)));
    expect(all.filter((r) => !r.error)).toHaveLength(1);
    expect(new Set(all.flatMap((r) => (r.error ? [r.error.message] : [])))).toEqual(new Set(['already_paid']));
  });
  it('nobody can claim a gateway payment by hand, and customers, barbers and strangers record none', async () => {
    const s = await openSalon(owner);
    await join(owner, s.id, desk, 'receptionist');
    await join(owner, s.id, chairOnly, 'barber');
    const id = await served(people[0]!, s);
    expect((await pay(owner, id, 250, 'bkash')).error?.code).toBe('42501');
    expect((await pay(people[0]!, id)).error?.code).toBe('42501');
    for (const p of [outsider, chairOnly]) expect((await pay(p, id)).error?.code).toBe('P0002');
    expect((await pay(owner, id, 0)).error?.code).toBe('23514');
    expect((await pay(desk, id, 200, 'mobile')).error).toBeNull();
  });
  it('a mistake is cancelled by a manager, stays on record, and can be entered again', async () => {
    const s = await openSalon(owner);
    await join(owner, s.id, desk, 'receptionist');
    const id = await served(people[0]!, s);
    const wrong = (await pay(desk, id, 2500)).data!;
    expect((await desk.db.rpc('void_payment', { p_payment_id: wrong })).error?.code).toBe('P0002');
    expect((await owner.db.rpc('void_payment', { p_payment_id: wrong })).error).toBeNull();
    expect((await owner.db.rpc('void_payment', { p_payment_id: wrong })).error?.message).toBe('invalid_transition');
    expect((await pay(desk, id, 250)).error).toBeNull();
    const seen = (await people[0]!.db.from('payments').select('status, amount_bdt').eq('booking_id', id).order('created_at')).data;
    expect(seen).toEqual([{ status: 'cancelled', amount_bdt: 2500 }, { status: 'paid', amount_bdt: 250 }]);
    await join(owner, s.id, chairOnly, 'barber');
    expect((await desk.db.from('payments').select('id').eq('booking_id', id)).data).toHaveLength(2);
    for (const p of [outsider, chairOnly]) expect((await p.db.from('payments').select('id').eq('booking_id', id)).data).toEqual([]);
  });
});

describe('salon report', () => {
  it('matches the rows it is made from', async () => {
    const s = await openSalon(owner, 1, 10);
    const ids = [await served(people[0]!, s), await served(people[1]!, s), await served(people[2]!, s)];
    await pay(owner, ids[0]!, 250); await pay(owner, ids[1]!, 200, 'mobile');
    const missed = (await serial(people[0]!, s)).data!;
    await move(missed, 'no_show');
    await sql(`update bookings set business_date = $2 where id = $1`, [ids[1], plus(s.today, -1)]);
    const today = (await report(owner, s)).data as Report;
    expect(today).toMatchObject({ taken: 250, taken_mobile: 0, taken_before: 200, completed: 2, unpaid: 1, unpaid_total: 250, no_show: 1 });
    const two = (await report(owner, s, plus(s.today, -1))).data as Report;
    expect(two).toMatchObject({ taken: 450, taken_mobile: 200, completed: 3 });
    expect(two.days).toEqual([{ date: plus(s.today, -1), taken: 200, completed: 1 }, { date: s.today, taken: 250, completed: 2 }]);
    expect(two.services).toMatchObject([{ name: 'Haircut', times: 3 }]);
    expect(two.barbers).toMatchObject([{ taken: 450 }]);
    expect((await report(owner, s, '2020-01-01')).error?.message).toBe('bad_range');
    const empty = (await report(owner, await openSalon(owner))).data as Report;
    expect(empty).toMatchObject({ taken: 0, completed: 0, barbers: [], services: [] });
  });
  it('is for the owner and managers of that salon alone', async () => {
    const s = await openSalon(owner);
    await join(owner, s.id, desk, 'receptionist');
    for (const p of [desk, outsider, admin]) {
      expect((await report(p, s)).error?.code).toBe('42501');
      expect((await p.db.rpc('salon_customers', { p_salon_id: s.id })).error?.code).toBe('42501');
    }
  });
  it('lists customers once each, with visits and money', async () => {
    const s = await openSalon(owner, 1, 10);
    const [a] = [await served(people[0]!, s), await served(people[0]!, s)];
    await pay(owner, a, 300);
    for (const phone of ['+8801911222333', '+8801911222333', undefined])
      await owner.db.rpc('add_walk_in', { p_key: randomUUID(), p_salon_id: s.id, p_service_ids: [s.service], p_name: 'Walker', p_phone: phone });
    const rows = (await owner.db.rpc('salon_customers', { p_salon_id: s.id })).data!;
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ name: 'Tanvir Ahmed', registered: true, visits: 2, spent: 300, last_visit: s.today });
    expect(rows[1]).toMatchObject({ name: 'Walker', registered: false, visits: 0, spent: 0 });
    expect((await owner.db.rpc('salon_customers', { p_salon_id: s.id, p_query: '01911222' })).data).toHaveLength(1);
  });
});

describe('reviews', () => {
  it('come only from the customer who was served, one per visit, and can be changed', async () => {
    const s = await openSalon(owner);
    const waiting = (await serial(people[0]!, s)).data!;
    expect((await review(people[0]!, waiting)).error?.message).toBe('review_not_ready');
    await move(waiting, 'in_service'); await move(waiting, 'completed');
    for (const p of [outsider, owner]) expect((await review(p, waiting)).error?.code).toBe('P0002');
    expect((await review(people[0]!, waiting, 6)).error?.code).toBe('23514');
    expect((await review(people[0]!, waiting, 4, ' Good cut ')).error).toBeNull();
    expect((await review(people[0]!, waiting, 5, 'Better')).error).toBeNull();
    const shown = (await anon().from('reviews').select('author_name, rating, comment').eq('salon_id', s.id)).data;
    expect(shown).toEqual([{ author_name: 'Tanvir A.', rating: 5, comment: 'Better' }]);
    expect((await owner.db.from('notifications').select('id').eq('salon_id', s.id).eq('kind', 'review_new')).data).toHaveLength(1);
  });
  it('keep the writer private, and staff cannot praise their own salon', async () => {
    const s = await openSalon(owner);
    for (const c of ['customer_id', 'booking_id'] as const) expect((await anon().from('reviews').select(c)).error?.code).toBe('42501');
    expect((await owner.db.from('reviews').select('customer_id')).error?.code).toBe('42501');
    expect((await review(owner, await served(owner, s))).error?.message).toBe('own_salon');
    const old = await served(people[1]!, s);
    await sql(`update bookings set business_date = business_date - 90 where id = $1`, [old]);
    expect((await review(people[1]!, old)).error?.message).toBe('review_closed');
  });
  it('count towards the rating until the admin hides them; editing does not bring one back', async () => {
    const s = await openSalon(owner, 1, 10);
    const bad = await served(people[0]!, s);
    await review(people[0]!, bad, 1, 'abuse'); await review(people[1]!, await served(people[1]!, s), 4);
    const card = async () => (await anon().rpc('salons_by_id', { p_ids: [s.id] })).data![0];
    expect(await card()).toMatchObject({ rating: 2.5, review_count: 2 });
    const id = (await people[0]!.db.from('reviews').select('id').eq('booking_id', bad).single()).data!.id;
    expect((await owner.db.rpc('moderate_review', { p_review_id: id, p_status: 'hidden' })).error?.code).toBe('42501');
    expect((await admin.db.rpc('moderate_review', { p_review_id: id, p_status: 'hidden' })).error).toBeNull();
    await review(people[0]!, bad, 1, 'abuse again');
    expect(await card()).toMatchObject({ rating: 4, review_count: 1 });
    expect((await anon().from('reviews').select('id').eq('id', id)).data).toEqual([]);
  });
});

describe('complaints', () => {
  it('go to the admin, unseen by the salon, and the answer reaches the customer', async () => {
    const s = await openSalon(owner);
    const id = (await serial(people[0]!, s)).data!;
    const send = (p: Person) => p.db.rpc('submit_complaint', { p_booking_id: id, p_body: 'They refused to serve me.' });
    expect((await send(outsider)).error?.code).toBe('P0002');
    const made = await Promise.all([send(people[0]!), send(people[0]!)]);
    expect(made.map((r) => r.error?.message ?? 'ok').sort()).toEqual(['already_reported', 'ok']);
    const c = made.find((r) => r.data)!.data!;
    expect((await owner.db.from('complaints').select('id').eq('id', c)).data).toEqual([]);
    const answer = (p: Person, p_status: 'in_progress' | 'resolved' | 'open', p_resolution?: string) => p.db.rpc('update_complaint', { p_complaint_id: c, p_status, p_resolution });
    expect((await answer(owner, 'resolved', 'x')).error?.code).toBe('42501');
    expect((await answer(admin, 'in_progress')).error).toBeNull();
    expect((await answer(admin, 'resolved')).error?.message).toBe('reason_required');
    expect((await answer(admin, 'resolved', 'We spoke to the salon.')).error).toBeNull();
    expect((await answer(admin, 'in_progress')).error?.message).toBe('invalid_transition');
    expect((await people[0]!.db.from('complaints').select('status, resolution').eq('id', c)).data).toEqual([{ status: 'resolved', resolution: 'We spoke to the salon.' }]);
    expect((await people[0]!.db.from('notifications').select('id').eq('salon_id', s.id).eq('kind', 'complaint_answered')).data).toHaveLength(1);
  });
});

describe('subscriptions', () => {
  it('extend from the current end, count a double tap once, and are visible to that owner only', async () => {
    const s = await openSalon(owner);
    const plan = (await admin.db.rpc('save_plan', { p_id: null as never, p_name: 'Basic', p_price: 500, p_is_active: true })).data!;
    const key = randomUUID();
    const take = (p: Person, k = randomUUID()) => p.db.rpc('record_subscription_payment', { p_key: k, p_salon_id: s.id, p_plan_id: plan, p_months: 1, p_amount: 500 });
    expect((await take(owner)).error?.code).toBe('42501');
    const both = await Promise.all([take(admin, key), take(admin, key)]);
    expect(both[0].data).toBe(both[1].data);
    const second = (await take(admin)).data!;
    expect(Date.parse(second) - Date.parse(both[0].data!)).toBeGreaterThan(27 * 864e5);
    expect((await owner.db.from('subscription_payments').select('amount_bdt').eq('salon_id', s.id)).data).toHaveLength(2);
    expect((await outsider.db.from('subscription_payments').select('id').eq('salon_id', s.id)).data).toEqual([]);
    expect((await outsider.db.from('salon_subscriptions').select('id').eq('salon_id', s.id)).data).toEqual([]);
    expect((await admin.db.rpc('cancel_subscription', { p_salon_id: s.id })).error).toBeNull();
    expect((await admin.db.rpc('cancel_subscription', { p_salon_id: s.id })).error?.message).toBe('invalid_transition');
  });
});

describe('admin', () => {
  it('reports and lists are closed to everyone else', async () => {
    const s = await openSalon(owner);
    for (const db of [owner.db, anon()]) {
      const answers = await Promise.all([
        db.rpc('admin_report', { p_from: s.today, p_to: s.today }), db.rpc('admin_salon_report', { p_from: s.today, p_to: s.today }), db.rpc('admin_bookings'), db.rpc('admin_audit'),
        db.rpc('save_plan', { p_id: null as never, p_name: 'Free', p_price: 0, p_is_active: true }), db.rpc('cancel_subscription', { p_salon_id: s.id }),
        db.rpc('save_platform_settings', { p_registrations_open: false, p_support_phone: '', p_support_email: '', p_notice: 'x', p_notice_bn: '' })]);
      expect(answers.map((a) => a.error?.code)).toEqual(answers.map(() => '42501'));
      expect((await db.from('platform_settings').update({ notice: 'x' }).eq('id', true)).error?.code).toBe('42501');
    }
  });
  it('totals equal the salon rows, and the booking list finds people and salons', async () => {
    const s = await openSalon(owner);
    await pay(owner, await served(people[2]!, s), 275);
    const range = { p_from: s.today, p_to: s.today };
    const total = (await admin.db.rpc('admin_report', range)).data as { taken: number; bookings: number; fees: number };
    const rows = (await admin.db.rpc('admin_salon_report', range)).data!;
    expect(rows.find((r) => r.salon_id === s.id)).toMatchObject({ taken: 275, bookings: 1, completed: 1 });
    if (rows.length < 1000) expect(rows.reduce((n, r) => n + Number(r.taken), 0)).toBeCloseTo(total.taken, 2);
    const found = (await admin.db.rpc('admin_bookings', { p_query: 'mitu', p_status: 'completed' })).data!;
    expect(found[0]).toMatchObject({ customer_name: 'Mitu', taken: 275, salon_name: 'Test Salon' });
    expect((await admin.db.rpc('admin_audit', { p_entity: 'payments' })).data![0]).toMatchObject({ actor: 'Owner', entity: 'payments', action: 'insert' });
  });
  it('can stop new salon registrations', async () => {
    const save = (open: boolean) => admin.db.rpc('save_platform_settings', { p_registrations_open: open, p_support_phone: '+8801711000000', p_support_email: '', p_notice: '', p_notice_bn: '' });
    expect((await save(false)).error).toBeNull();
    try { expect((await outsider.db.rpc('register_salon', salonArgs())).error?.message).toBe('registrations_closed'); }
    finally { await save(true); }
    expect((await anon().from('platform_settings').select('support_phone, support_email')).data).toEqual([{ support_phone: '+8801711000000', support_email: null }]);
  });
});
