import { expect, test, type Page } from '@playwright/test';
import { db, fresh, PASSWORD, phone, register, run, signIn } from './helpers';

test.describe.configure({ mode: 'serial' });
let person: Page, admin: Page;
const email = `signin-${run}@ketedei.test`;
const name = `Mitu Sultana ${run}`;
const again = async (page: Page, as: 'Customer' | 'Salon') => {
  await page.context().clearCookies();
  await page.goto('/login');
  await page.getByRole('link', { name: as, exact: true }).click();
  await page.waitForURL(`**/login?as=${as.toLowerCase()}`);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
};

test.beforeAll(async ({ browser }) => {
  await db.query('truncate private.rate_limits');
  [person, admin] = await Promise.all([fresh(browser), fresh(browser)]);
  await register(person, name, email, phone(31));
});
test.afterAll(() => db.end());

test('a customer lands on the salon list, and someone without a salon is asked to register one', async () => {
  expect(person.url()).toMatch(/\/salons$/);
  await again(person, 'Customer');
  await person.waitForURL('**/salons');
  await again(person, 'Salon');
  await person.waitForURL('**/business/new');
});

test('a number that another account has is explained, and can be replaced without losing the booking', async ({ browser }) => {
  const second = await fresh(browser);
  await register(second, 'Second Phone', `signin-dup-${run}@ketedei.test`, phone(31));
  await second.waitForURL('**/account');
  await expect(second.getByText('belongs to another account, so it was not saved')).toBeVisible();
  const { rows: [salon] } = await db.query(`insert into salons (slug, name, phone, district_id, area, address_line, status) values ($1, 'Phone Test', '+8801711000078', 18, 'Uttara', 'Sector 4, House 10', 'approved') returning id`, [`phone-${run}`]);
  await db.query(`insert into business_hours (salon_id, weekday, opens_at, closes_at)
    select $1, d, date_trunc('hour', (now() at time zone 'Asia/Dhaka') - interval '1 hour')::time, date_trunc('hour', (now() at time zone 'Asia/Dhaka') - interval '2 hours')::time from generate_series(0, 6) d`, [salon.id]);
  await db.query(`insert into services (salon_id, name, price_bdt, duration_minutes) values ($1, 'Haircut', 250, 30)`, [salon.id]);
  await db.query(`insert into barbers (salon_id, display_name) values ($1, 'Shuvo')`, [salon.id]);
  await second.goto(`/book/phone-${run}`);
  await second.getByLabel('Haircut').check();
  await second.getByRole('button', { name: 'Continue' }).click();
  await second.getByRole('link', { name: /Shuvo/ }).click();
  await second.getByRole('link', { name: /Live serial/ }).click();
  const save = async (number: string) => { await second.getByLabel('Mobile number').fill(number); await second.getByRole('button', { name: 'Save number' }).click(); };
  await save(phone(31));
  await expect(second.getByText('That mobile number belongs to another account.').first()).toBeVisible();
  await save(phone(32));
  await second.getByRole('button', { name: 'Confirm booking' }).click();
  await second.waitForURL(/\/bookings\/[0-9a-f-]{36}$/);
  await second.context().close();
});

test('salon people land in their own salon whichever option they pick', async () => {
  const { rows: [salon] } = await db.query(`insert into salons (slug, name, phone, district_id, area, address_line, status) values ($1, $2, '+8801711000077', 18, 'Uttara', 'Sector 4, House 9', 'approved') returning id`, [`signin-${run}`, `Door ${run}`]);
  await db.query(`insert into salon_members (salon_id, profile_id, role) select $1, id, 'owner' from auth.users where email = $2`, [salon.id, email]);
  for (const as of ['Customer', 'Salon'] as const) { await again(person, as); await person.waitForURL(`**/business/${salon.id}`); }
});

test('a page asked for before signing in still wins', async () => {
  await person.context().clearCookies();
  await person.goto('/favourites');
  await expect(person.getByRole('link', { name: 'Customer', exact: true })).toHaveCount(0);
  await person.getByLabel('Email').fill(email);
  await person.getByLabel('Password').fill(PASSWORD);
  await person.getByRole('button', { name: 'Sign in' }).click();
  await person.waitForURL('**/favourites');
});

test('the admin sees who signed in, when and on what; nobody else can', async () => {
  expect((await person.goto('/admin/users'))?.status()).toBe(404);
  await signIn(admin, 'admin@ketedei.test', 'KeteDei-dev-2026');
  await admin.waitForURL('**/admin');
  await admin.getByRole('link', { name: 'Users and sign-ins' }).click();
  await admin.getByLabel('Name, email or phone').fill(email);
  await admin.getByRole('button', { name: 'Search' }).click();
  const rows = admin.getByRole('listitem').filter({ hasText: name });
  await expect(rows).toHaveCount(6); // the email link, then five passwords
  await expect(rows.first()).toContainText(`Owner, Door ${run}`);
  await expect(rows.first()).toContainText(/Chrome · (Linux|Windows|Mac)/);
  await admin.getByRole('link', { name: 'All accounts' }).click();
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText(/Sign-ins\s*6/);
  for (const width of [360, 1280]) {
    await admin.setViewportSize({ width, height: 800 });
    for (const path of ['/admin/users', '/admin/users?view=accounts', '/admin/salons']) {
      await admin.goto(path);
      expect(await admin.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${path} at ${width}`).toBeLessThanOrEqual(0);
    }
  }
});
