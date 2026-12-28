import { expect, test, type Browser, type Page } from '@playwright/test';
import pg from 'pg';

const DATABASE_URL = process.env.DATABASE_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
const MAILBOX = 'http://127.0.0.1:54324'; // Mailpit, started by the Supabase CLI
const PASSWORD = 'a-long-password-1';
const run = Date.now();
const db = new pg.Pool({ connectionString: DATABASE_URL });
const salonName = `Kobi Hair Studio ${run}`;

test.describe.configure({ mode: 'serial' });
let owner: Page, admin: Page, staff: Page, visitor: Page;
let businessUrl: string, publicUrl: string;

const fresh = async (browser: Browser) => (await browser.newContext()).newPage();
const toast = (page: Page, text: string) => expect(page.getByText(text).last()).toBeVisible();

async function emailLink(to: string, path: string) {
  let link: string | undefined;
  await expect.poll(async () => {
    const { messages } = await (await fetch(`${MAILBOX}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`)).json();
    for (const { ID } of messages) {
      const { HTML } = await (await fetch(`${MAILBOX}/api/v1/message/${ID}`)).json();
      const found = /href="([^"]+)"/.exec(HTML)?.[1]?.replaceAll('&amp;', '&');
      if (found?.includes(path)) { link = found; return true; }
    }
    return false;
  }).toBe(true);
  return link!;
}

async function register(page: Page, name: string, email: string, phone: string) {
  await page.goto('/register');
  await page.getByLabel('Full name').fill(name);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mobile number').fill(phone);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
  await page.goto(await emailLink(email, 'type=email'));
  await expect(page.getByRole('heading', { name: 'Your account' })).toBeVisible();
}
async function signIn(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}
const phone = (n: number) => `019${String((run + n) % 1e8).padStart(8, '0')}`;

test.beforeAll(async ({ browser }) => {
  await db.query('truncate private.rate_limits');
  [owner, admin, staff, visitor] = await Promise.all([fresh(browser), fresh(browser), fresh(browser), fresh(browser)]);
});
test.afterAll(() => db.end());

test('a new owner registers, confirms by email and is asked to fix mistakes', async () => {
  await owner.goto('/business/new');
  await expect(owner).toHaveURL(/\/login\?next=%2Fbusiness%2Fnew/);
  await owner.goto('/register');
  await owner.getByRole('button', { name: 'Create account' }).click();
  await expect(owner.getByText('Enter a Bangladeshi mobile number')).toBeVisible();
  await register(owner, 'Kobi Ahmed', `owner-${run}@ketedei.test`, phone(1));
  const cookies = (await owner.context().cookies()).filter((c) => c.name.startsWith('sb-'));
  expect(cookies.length).toBeGreaterThan(0);
  expect(cookies.every((c) => c.httpOnly)).toBe(true);
  expect(await owner.evaluate(() => localStorage.length)).toBe(0);
});

test('the owner registers a salon, which stays private', async () => {
  await owner.goto('/business/new');
  await owner.getByLabel('Salon name (English)').fill(salonName);
  await owner.getByLabel('Salon phone').fill('123');
  await owner.getByLabel('Area or thana').fill('Banani');
  await owner.getByLabel('Street address').fill('Road 11, House 40');
  await owner.getByRole('button', { name: 'Send for verification' }).click();
  await expect(owner.getByText('Fill this in')).toBeVisible();
  await expect(owner.getByText('Enter a Bangladeshi mobile number')).toBeVisible();
  await expect(owner.getByLabel('Salon name (English)')).toHaveValue(salonName);
  await owner.getByLabel('Salon phone').fill('০১৭১১-০০০০৫৫');
  await owner.getByLabel('District').selectOption({ label: 'Dhaka' });
  await owner.getByRole('button', { name: 'Send for verification' }).click();
  await owner.waitForURL(/\/business\/[0-9a-f-]{36}$/);
  businessUrl = owner.url();
  await expect(owner.getByRole('heading', { name: 'Waiting for verification' })).toBeVisible();
  publicUrl = (await owner.getByRole('link', { name: 'View public page' }).getAttribute('href'))!;
  expect((await visitor.goto(publicUrl))?.status()).toBe(404);
});

test('the owner adds, edits, hides and deletes services', async () => {
  await owner.goto(`${businessUrl}/services`);
  const add = async (name: string, price: string, minutes: string) => {
    await owner.getByRole('button', { name: 'Add service' }).first().click();
    const dialog = owner.getByRole('dialog');
    await dialog.getByLabel('Service name (English)').fill(name);
    await dialog.getByLabel('Price (৳)').fill(price);
    await dialog.getByLabel('Time needed (minutes)').fill(minutes);
    await dialog.getByRole('button', { name: 'Add service' }).click();
  };
  await add('Haircut', '৩৫০', '3');
  await expect(owner.getByText('Enter 5 to 480 minutes')).toBeVisible();
  await owner.getByLabel('Time needed (minutes)').fill('30');
  await owner.getByRole('dialog').getByRole('button', { name: 'Add service' }).click();
  await expect(owner.getByText('৳350')).toBeVisible();
  await add('haircut', '100', '10');
  await toast(owner, 'You already have a service with that name.');
  await owner.getByLabel('Service name (English)').fill('Head massage');
  await owner.getByRole('dialog').getByRole('button', { name: 'Add service' }).click();
  await expect(owner.getByText('Head massage')).toBeVisible();
  await owner.getByRole('button', { name: 'Edit: Haircut' }).click();
  await owner.getByLabel('Price (৳)').fill('400');
  await owner.getByRole('button', { name: 'Save changes' }).click();
  await expect(owner.getByText('৳400')).toBeVisible();
  await owner.getByRole('button', { name: 'Hide from page: Head massage' }).click();
  await expect(owner.getByText('Hidden')).toBeVisible();
  await add('Mistake', '1', '5');
  await owner.getByRole('button', { name: 'Delete: Mistake' }).click();
  await owner.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await expect(owner.getByText('Mistake', { exact: true })).toHaveCount(0);
});

test('opening hours save together and refuse nonsense', async () => {
  await owner.goto(`${businessUrl}/hours`);
  await owner.getByRole('checkbox', { name: 'Friday: Open' }).uncheck();
  await owner.getByLabel('Sunday: Closes').fill('08:00');
  await owner.getByRole('button', { name: 'Save changes' }).click();
  await expect(owner.getByText('Closing time must be after opening time')).toBeVisible();
  await owner.getByLabel('Sunday: Closes').fill('22:30');
  await owner.getByRole('button', { name: 'Save changes' }).click();
  await toast(owner, 'Changes saved');
  await owner.reload();
  await expect(owner.getByRole('checkbox', { name: 'Friday: Open' })).not.toBeChecked();
  await expect(owner.getByLabel('Sunday: Closes')).toHaveValue('22:30');
});

test('the admin rejects with a reason, the owner resends, the admin approves', async () => {
  await signIn(admin, 'admin@ketedei.test', 'KeteDei-dev-2026');
  await admin.waitForURL('**/account');
  const review = () => admin.getByRole('article').filter({ hasText: salonName });
  await admin.goto('/admin/salons');
  await review().getByRole('button', { name: 'Reject' }).click();
  await admin.getByRole('dialog').getByRole('button', { name: 'Reject' }).click();
  await expect(admin.getByText('Fill this in')).toBeVisible();
  await admin.getByLabel('Reason').fill('Please add your trade licence number.');
  await admin.getByRole('dialog').getByRole('button', { name: 'Reject' }).click();
  await expect(review()).toHaveCount(0);
  await owner.goto(businessUrl);
  await expect(owner.getByText('Please add your trade licence number.')).toBeVisible();
  await owner.getByRole('button', { name: 'Send again' }).click();
  await expect(owner.getByRole('heading', { name: 'Waiting for verification' })).toBeVisible();
  await admin.reload();
  await review().getByRole('button', { name: 'Approve' }).click();
  await expect(review()).toHaveCount(0);
});

test('the public now sees the salon, its visible prices and nothing private', async () => {
  expect((await visitor.goto(publicUrl))?.status()).toBe(200);
  await expect(visitor.getByRole('heading', { name: salonName })).toBeVisible();
  await expect(visitor.getByText('৳400')).toBeVisible();
  await expect(visitor.getByText('Head massage')).toHaveCount(0);
  await visitor.getByRole('button', { name: 'বাংলা' }).click();
  await expect(visitor.getByText('৳৪০০')).toBeVisible();
  await expect(visitor.locator('html')).toHaveAttribute('lang', 'bn');
});

test('a barber joins by invitation, can look but not edit, and loses access when removed', async () => {
  const email = `barber-${run}@ketedei.test`;
  await owner.goto(`${businessUrl}/team`);
  await owner.getByLabel('Email').fill(email);
  await owner.getByRole('button', { name: 'Send invitation' }).click();
  await expect(owner.getByText(email)).toBeVisible();
  await register(staff, 'Jamal Barber', email, phone(2));
  expect((await staff.goto(businessUrl))?.status()).toBe(404);
  await staff.goto('/account');
  await staff.getByRole('button', { name: 'Accept invitation' }).click();
  await staff.getByRole('link', { name: new RegExp(salonName) }).click();
  await staff.getByRole('link', { name: 'Services and prices' }).click();
  await expect(staff.getByText('You can view this page.')).toBeVisible();
  await expect(staff.getByRole('button', { name: 'Add service' })).toHaveCount(0);
  await owner.reload();
  await owner.getByRole('button', { name: 'Remove: Jamal Barber' }).click();
  await owner.getByRole('dialog').getByRole('button', { name: 'Remove' }).click();
  await toast(owner, 'Removed from the team');
  expect((await staff.goto(businessUrl))?.status()).toBe(404);
});

test('the API refuses what it should', async ({ request }) => {
  const salonId = businessUrl.split('/').pop();
  const service = { name: 'X service', price_bdt: 1, duration_minutes: 10 };
  const origin = 'http://localhost:3000';
  expect((await request.post(`/api/v1/salons/${salonId}/services`, { data: service, headers: { origin } })).status()).toBe(401);
  const asStaff = staff.context().request;
  expect((await asStaff.post(`/api/v1/salons/${salonId}/services`, { data: service, headers: { origin } })).status()).toBe(403);
  const asOwner = owner.context().request;
  expect((await asOwner.post(`/api/v1/salons/${salonId}/services`, { data: service, headers: { origin: 'https://evil.example' } })).status()).toBe(403);
  const invalid = await asOwner.post(`/api/v1/salons/${salonId}/services`, { data: { name: '' }, headers: { origin } });
  expect(invalid.status()).toBe(422);
  expect(await invalid.json()).toMatchObject({ ok: false, error: { code: 'invalid_input', fields: { name: 'too_short', price_bdt: 'number' } } });
  expect((await staff.goto('/admin/salons'))?.status()).toBe(404);
  expect((await staff.goto('/login?next=//evil.example'))?.url()).toBe('http://localhost:3000/account');
});

test('password reset works once, and repeated wrong passwords are slowed down', async () => {
  const email = `barber-${run}@ketedei.test`;
  const page = visitor;
  await page.context().clearCookies();
  await page.goto('/forgot-password');
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Send reset link' }).click();
  await expect(page.getByText('If that email has an account')).toBeVisible();
  const link = await emailLink(email, 'type=recovery');
  await page.goto(link);
  await page.getByLabel('Password').fill('another-password-2');
  await page.getByRole('button', { name: 'Save new password' }).click();
  await page.waitForURL('**/account');
  await page.context().clearCookies();
  await page.goto(link);
  await expect(page.getByText('That link has expired or was already used.')).toBeVisible();
  const codes: string[] = [];
  for (let i = 0; i < 11; i++) {
    const res = await page.request.post('/api/v1/auth/sign-in', { data: { email, password: 'wrong' }, headers: { origin: 'http://localhost:3000' } });
    codes.push((await res.json()).error.code);
  }
  expect(codes).toEqual([...Array(10).fill('bad_credentials'), 'rate_limited']);
});

test('no screen scrolls sideways on phone, tablet or desktop', async () => {
  for (const width of [360, 768, 1280]) {
    await owner.setViewportSize({ width, height: 800 });
    for (const path of ['/', publicUrl, '/account', '/business/new', businessUrl, `${businessUrl}/services`, `${businessUrl}/hours`, `${businessUrl}/profile`, `${businessUrl}/team`]) {
      await owner.goto(path);
      const [content, screen] = await owner.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
      expect(content, `${path} at ${width}px`).toBeLessThanOrEqual(screen!);
    }
  }
});
