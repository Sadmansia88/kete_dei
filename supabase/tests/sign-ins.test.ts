import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { anon, join, person, pool, salonFor, sql, superAdmin, type Person } from './helpers';

afterAll(() => pool.end());
let admin: Person, someone: Person;
beforeAll(async () => { [admin, someone] = await Promise.all([superAdmin(), person('Nadia Rahman', { phone: '+8801755512345' })]); });
const rows = async (id: string) => sql('select user_agent from sign_ins where profile_id = $1 order by id', [id]);

describe('sign-in history', () => {
  it('records each sign-in once, and not a refresh or a wrong password', async () => {
    expect(await rows(someone.id)).toHaveLength(1);
    await someone.db.auth.refreshSession();
    await anon().auth.signInWithPassword({ email: someone.email, password: 'wrong-password' });
    expect(await rows(someone.id)).toHaveLength(1);
    await anon().auth.signInWithPassword({ email: someone.email, password: 'test-password-123' });
    expect(await rows(someone.id)).toHaveLength(2);
  });
  it('survives signing out', async () => {
    const p = await person('Leaver');
    await p.db.auth.signOut();
    expect(await rows(p.id)).toHaveLength(1);
  });
  it('never blocks a sign-in when recording fails', async () => {
    const p = await person('Unlucky');
    await sql(`alter table sign_ins add constraint broken check (profile_id <> '${p.id}') not valid`);
    try {
      expect((await anon().auth.signInWithPassword({ email: p.email, password: 'test-password-123' })).error).toBeNull();
    } finally { await sql('alter table sign_ins drop constraint broken'); }
  });
  it('is for the platform admin alone', async () => {
    await salonFor(someone);
    for (const db of [anon(), someone.db]) {
      expect((await db.rpc('admin_sign_ins')).error?.code).toBe('42501');
      expect((await db.rpc('admin_accounts')).error?.code).toBe('42501');
    }
    for (const db of [anon(), someone.db, admin.db]) expect((await db.from('sign_ins').select('*')).error?.code).toBe('42501');
  });
  it('finds people by name, email or phone, with their salon role', async () => {
    for (const q of ['nadia rah', someone.email, '01755512345', '+8801755512345']) {
      const { data } = await admin.db.rpc('admin_accounts', { p_query: q });
      const found = data!.find((r) => r.id === someone.id);
      expect(found, q).toMatchObject({ full_name: 'Nadia Rahman', phone: '+8801755512345', salons: [{ role: 'owner', name: 'Test Salon' }] });
      expect(Number(found!.sign_in_count)).toBe(2);
    }
    expect((await admin.db.rpc('admin_accounts', { p_query: '%' })).data).toEqual([]);
    const list = (await admin.db.rpc('admin_sign_ins', { p_query: someone.email })).data!;
    expect(list).toHaveLength(2);
    expect(Date.parse(list[0]!.signed_in_at)).toBeGreaterThanOrEqual(Date.parse(list[1]!.signed_in_at));
  });
});
