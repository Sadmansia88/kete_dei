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
  await admin.waitForURL('**/admin/salons');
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
