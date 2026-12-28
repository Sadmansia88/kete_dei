import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { anon, barber, booking, join, person, pool, salonArgs, salonFor, sql, superAdmin, type Person } from './helpers';

let a: Person, b: Person, manager: Person, receptionist: Person, staffBarber: Person, customer: Person, stranger: Person, admin: Person;
let salonA: string, salonB: string, pendingSalon: string, serviceA: string, ownBooking: string, otherBooking: string;

beforeAll(async () => {
  [a, b, manager, receptionist, staffBarber, customer, stranger, admin] = await Promise.all([
    person('OwnerA'), person('OwnerB'), person('Manager'), person('Receptionist'), person('BarberStaff'), person('Customer'), person('Stranger'), superAdmin()]);
  salonA = await salonFor(a);
  salonB = await salonFor(b);
  pendingSalon = await salonFor(b, false);
  await join(a, salonA, manager, 'manager');
  await join(a, salonA, receptionist, 'receptionist');
  await join(a, salonA, staffBarber, 'barber');
  const { data } = await a.db.from('services').insert({ salon_id: salonA, name: 'Haircut', price_bdt: 250, duration_minutes: 30 }).select('id').single();
  serviceA = data!.id;
  ownBooking = await booking(salonA, await barber(salonA, staffBarber.id), customer.id);
  otherBooking = await booking(salonA, await barber(salonA), stranger.id);
});
afterAll(() => pool.end());

const bookingIds = async (p: Person) => ((await p.db.from('bookings').select('id').eq('salon_id', salonA)).data ?? []).map((r) => r.id).sort();

describe('every table is protected', () => {
  it('has RLS switched on everywhere', async () => {
    expect(await sql(`select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity`)).toEqual([]);
  });
  it('gives visitors no write rights on any table', async () => {
    expect(await sql(`select table_name, privilege_type from information_schema.role_table_grants
      where grantee = 'anon' and table_schema = 'public' and privilege_type <> 'SELECT'`)).toEqual([]);
  });
  it('pins search_path on every security definer function', async () => {
    expect(await sql(`select proname from pg_proc where pronamespace in ('public'::regnamespace, 'private'::regnamespace)
      and prosecdef and not coalesce(proconfig::text like '%search_path%', false)`)).toEqual([]);
  });
  it.each(['profiles', 'bookings', 'payments', 'salon_members', 'salon_verifications', 'audit_logs', 'queue_tickets'] as const)(
    'refuses visitors on %s', async (table) => expect((await anon().from(table).select('*')).error?.code).toBe('42501'));
});

describe('salon isolation', () => {
  it('hides one salon\'s private rows from another owner', async () => {
    expect((await a.db.from('salon_verifications').select('*').eq('salon_id', salonB)).data).toEqual([]);
    expect((await a.db.from('salon_members').select('*').eq('salon_id', salonB)).data).toEqual([]);
    expect((await b.db.from('bookings').select('*').eq('salon_id', salonA)).data).toEqual([]);
    expect((await b.db.from('audit_logs').select('*').eq('salon_id', salonA)).data).toEqual([]);
    expect((await a.db.from('salons').select('id').eq('id', pendingSalon)).data).toEqual([]);
  });
  it('stops an owner changing another salon', async () => {
    expect((await b.db.from('services').update({ price_bdt: 1 }).eq('id', serviceA).select()).data).toEqual([]);
    expect((await b.db.from('services').insert({ salon_id: salonA, name: 'Fake', price_bdt: 1, duration_minutes: 10 })).error?.code).toBe('42501');
    expect((await b.db.from('salons').update({ name: 'Hijacked' }).eq('id', salonA).select()).data).toEqual([]);
    expect((await b.db.rpc('set_business_hours', { p_salon_id: salonA, p_hours: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, is_closed: true })) })).error?.code).toBe('42501');
    expect((await b.db.from('salon_invitations').insert({ salon_id: salonA, email: b.email, role: 'manager', invited_by: b.id })).error?.code).toBe('42501');
  });
  it('makes cross-salon links impossible even for the server', async () => {
    const foreign = await barber(salonB);
    await expect(sql('insert into barber_services (salon_id, barber_id, service_id) values ($1, $2, $3)', [salonA, foreign, serviceA])).rejects.toMatchObject({ code: '23503' });
    await expect(booking(salonA, foreign, null)).rejects.toMatchObject({ code: '23503' });
  });
});

describe('roles', () => {
  it('nobody can promote themselves', async () => {
    expect((await customer.db.from('profiles').update({ platform_role: 'super_admin' } as never).eq('id', customer.id)).error?.code).toBe('42501');
    expect((await b.db.from('salons').update({ status: 'approved' } as never).eq('id', pendingSalon)).error?.code).toBe('42501');
    expect((await b.db.rpc('review_salon', { p_salon_id: pendingSalon, p_decision: 'approved' })).error?.code).toBe('42501');
    expect((await staffBarber.db.from('salon_members').update({ role: 'owner' }).eq('profile_id', staffBarber.id).select()).data).toEqual([]);
    expect((await manager.db.from('salon_members').update({ role: 'owner' }).eq('profile_id', manager.id).select()).data).toEqual([]);
  });
  it('sign-up metadata cannot grant a role', async () => {
    const p = await person('Sneaky', { platform_role: 'super_admin', role: 'super_admin' });
    expect((await p.db.from('profiles').select('platform_role').single()).data).toEqual({ platform_role: 'customer' });
  });
  it('managers edit services, barbers and receptionists do not', async () => {
    expect((await manager.db.from('services').update({ price_bdt: 260 }).eq('id', serviceA).select('price_bdt')).data).toEqual([{ price_bdt: 260 }]);
    for (const p of [receptionist, staffBarber, customer]) {
      expect((await p.db.from('services').update({ price_bdt: 1 }).eq('id', serviceA).select()).data).toEqual([]);
    }
  });
  it('only the owner sees verification details', async () => {
    expect((await a.db.from('salon_verifications').select('trade_license_no').eq('salon_id', salonA)).data).toHaveLength(1);
    expect((await manager.db.from('salon_verifications').select('*').eq('salon_id', salonA)).data).toEqual([]);
  });
  it('a salon always keeps an owner', async () => {
    expect((await a.db.from('salon_members').delete().eq('salon_id', salonA).eq('profile_id', a.id)).error?.message).toBe('last_owner');
    expect((await a.db.from('salon_members').update({ role: 'manager' }).eq('salon_id', salonA).eq('profile_id', a.id)).error?.message).toBe('last_owner');
  });
});

describe('bookings', () => {
  it('each person sees exactly the bookings they should', async () => {
    const all = [ownBooking, otherBooking].sort();
    expect(await bookingIds(customer)).toEqual([ownBooking]);
    expect(await bookingIds(staffBarber)).toEqual([ownBooking]);
    expect(await bookingIds(b)).toEqual([]);
    for (const p of [a, manager, receptionist, admin]) expect(await bookingIds(p)).toEqual(all);
  });
  it('nobody can write bookings, tickets or payments directly', async () => {
    const row = { salon_id: salonA, customer_id: customer.id, mode: 'live_serial', business_date: '2027-01-11', customer_name: 'x', total_bdt: 0, duration_minutes: 30 } as const;
    for (const p of [customer, a, admin]) {
      expect((await p.db.from('bookings').insert(row)).error?.code).toBe('42501');
      expect((await p.db.from('bookings').update({ status: 'completed' }).eq('id', ownBooking)).error?.code).toBe('42501');
      expect((await p.db.from('payments').insert({ salon_id: salonA, booking_id: ownBooking, method: 'cash', amount_bdt: 1 })).error?.code).toBe('42501');
    }
  });
});

describe('visitors see only what is public', () => {
  it('lists verified salons and hides the rest', async () => {
    const ids = (await anon().from('salons').select('id').in('id', [salonA, pendingSalon])).data;
    expect(ids).toEqual([{ id: salonA }]);
    expect((await anon().from('business_hours').select('*').eq('salon_id', pendingSalon)).data).toEqual([]);
  });
  it('hides archived and hidden services', async () => {
    await a.db.from('services').insert({ salon_id: salonA, name: 'Hidden', price_bdt: 1, duration_minutes: 10, is_active: false });
    expect((await anon().from('services').select('name').eq('salon_id', salonA)).data).toEqual([{ name: 'Haircut' }]);
  });
});

describe('verification and invitations', () => {
  it('approves, notifies the owner, logs it, and refuses to run twice', async () => {
    const id = await salonFor(b, false);
    expect((await admin.db.rpc('review_salon', { p_salon_id: id, p_decision: 'rejected' })).error?.message).toBe('reason_required');
    expect((await admin.db.rpc('review_salon', { p_salon_id: id, p_decision: 'rejected', p_reason: 'Address is incomplete' })).error).toBeNull();
    expect((await b.db.rpc('resubmit_salon', { p_salon_id: id })).data?.status).toBe('pending');
    expect((await admin.db.rpc('review_salon', { p_salon_id: id, p_decision: 'approved' })).data?.status).toBe('approved');
    expect((await admin.db.rpc('review_salon', { p_salon_id: id, p_decision: 'approved' })).error?.message).toBe('invalid_transition');
    expect((await b.db.from('notifications').select('kind').eq('salon_id', id).order('created_at')).data).toEqual([{ kind: 'salon_rejected' }, { kind: 'salon_approved' }]);
    const log = await sql<{ actor_id: string }>(`select actor_id from audit_logs where entity = 'salons' and entity_id = $1 and changes ->> 'status' like '%approved%'`, [id]);
    expect(log).toEqual([{ actor_id: admin.id }]);
  });
  it('only the invited email can accept, and only once', async () => {
    const { data } = await a.db.from('salon_invitations').insert({ salon_id: salonA, email: stranger.email, role: 'barber', invited_by: a.id }).select('id').single();
    expect((await customer.db.rpc('accept_invitation', { p_invitation_id: data!.id })).error?.message).toBe('invitation_invalid');
    expect((await stranger.db.rpc('my_invitations')).data).toHaveLength(1);
    expect((await stranger.db.rpc('accept_invitation', { p_invitation_id: data!.id })).data).toBe(salonA);
    expect((await stranger.db.rpc('accept_invitation', { p_invitation_id: data!.id })).error?.message).toBe('invitation_invalid');
  });
  it('visitors and customers cannot call the server-only limiter', async () => {
    for (const db of [anon(), customer.db]) expect((await db.rpc('consume_rate_limit', { p_key: 'x', p_max: 1, p_window_seconds: 1 })).error).not.toBeNull();
    expect((await anon().rpc('register_salon', salonArgs())).error).not.toBeNull();
  });
});
