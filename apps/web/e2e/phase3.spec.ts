import { expect, test, type Page } from '@playwright/test';
import { db, fresh, phone, register, run, toast } from './helpers';

const name = `Uttara Chair ${run}`;
test.describe.configure({ mode: 'serial' });
let owner: Page, first: Page, second: Page;
let salonId: string, biz: string, slug: string;
const live = (page: Page, count = 1) => expect(page.locator('[data-live=true]')).toHaveCount(count, { timeout: 10_000 });

async function takeSerial(page: Page) {
  await page.goto(`/book/${slug}`);
  await page.getByLabel('Haircut').check();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('link', { name: /Sohel/ }).click();
  await page.getByRole('link', { name: /Live serial/ }).click();
  await page.getByRole('button', { name: 'Confirm booking' }).click();
  await page.waitForURL(/\/bookings\/[0-9a-f-]{36}$/);
}

test.beforeAll(async ({ browser }) => {
  await db.query('truncate private.rate_limits');
  [owner, first, second] = await Promise.all([fresh(browser), fresh(browser), fresh(browser)]);
  await register(owner, 'Queue Owner', `p3-owner-${run}@ketedei.test`, phone(21));
  await register(first, 'First Customer', `p3-first-${run}@ketedei.test`, phone(22));
  await register(second, 'Second Customer', `p3-second-${run}@ketedei.test`, phone(23));
  const { rows: [user] } = await db.query(`select id from auth.users where email = $1`, [`p3-owner-${run}@ketedei.test`]);
  slug = `uttara-${run}`;
  const { rows: [salon] } = await db.query(`insert into salons (slug, name, phone, district_id, area, address_line, status) values ($1, $2, '+8801711000088', 18, 'Uttara', 'Sector 7, House 3', 'approved') returning id`, [slug, name]);
  salonId = salon.id; biz = `/business/${salonId}`;
  await db.query(`insert into salon_members (salon_id, profile_id, role) values ($1, $2, 'owner')`, [salonId, user.id]);
  await db.query(`insert into business_hours (salon_id, weekday, opens_at, closes_at)
    select $1, d, date_trunc('hour', (now() at time zone 'Asia/Dhaka') - interval '1 hour')::time, date_trunc('hour', (now() at time zone 'Asia/Dhaka') - interval '2 hours')::time from generate_series(0, 6) d`, [salonId]);
  await db.query(`insert into services (salon_id, name, price_bdt, duration_minutes) values ($1, 'Haircut', 250, 30)`, [salonId]);
  await db.query(`insert into barbers (salon_id, display_name) values ($1, 'Sohel')`, [salonId]);
});
test.afterAll(() => db.end());

test('a new booking appears on the salon screen by itself', async () => {
  await owner.goto(`${biz}/bookings`);
  await live(owner);
  await takeSerial(first);
  await expect(owner.getByRole('button', { name: 'Start: First Customer' })).toBeVisible({ timeout: 4000 });
  await expect(owner.getByText('New booking: First Customer, Serial 1')).toBeVisible({ timeout: 4000 });
  await expect(owner.getByRole('link', { name: 'Notifications, 1 new' })).toBeVisible();
});

test('a walk-in joins the same queue, and the next customer sees them', async () => {
  await owner.getByRole('button', { name: 'Add walk-in' }).click();
  const dialog = owner.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Add walk-in' }).click();
  await expect(dialog.getByText('Fill this in').first()).toBeVisible();
  await dialog.getByLabel('Customer name').fill('Abdul Walk');
  await dialog.getByLabel('Haircut').check();
  await dialog.getByRole('button', { name: 'Add walk-in' }).dblclick();
  await expect(dialog).toHaveCount(0);
  await expect(owner.getByRole('button', { name: 'Start: Abdul Walk' })).toHaveCount(1);
  await expect(owner.getByText('Walk-in · Haircut')).toBeVisible();
  await takeSerial(second);
  await expect(second.locator('dt', { hasText: 'Ahead of you' }).locator('xpath=following-sibling::dd')).toHaveText('2');
});

test('"Call next" reaches the customer without a reload, wherever they are on the site', async () => {
  await live(first);
  await owner.getByRole('button', { name: 'Call next: Sohel' }).click();
  await expect(first.getByRole('alert').filter({ hasText: 'It is your turn' })).toBeVisible({ timeout: 4000 });
  await expect(first.getByText(`It is your turn at ${name}. Serial 1`)).toBeVisible();
  await expect(owner.getByText('Called', { exact: true })).toBeVisible();
  await expect(owner.getByRole('button', { name: 'Call again: Sohel' })).toBeVisible();

  await live(second);
  await owner.getByRole('button', { name: 'Start: First Customer' }).click();
  await expect(second.locator('dt', { hasText: 'Now serving' }).locator('xpath=following-sibling::dd')).toHaveText('1', { timeout: 4000 });
  await owner.getByRole('button', { name: 'Finish: First Customer' }).click();
  await expect(first.getByText('Completed')).toBeVisible({ timeout: 4000 });

  await second.goto('/salons');
  await second.waitForTimeout(1500);
  await owner.getByRole('button', { name: 'Call next: Sohel' }).click();
  await owner.getByRole('button', { name: 'Did not come: Abdul Walk' }).click();
  await expect(owner.getByRole('button', { name: 'Back in queue: Abdul Walk' })).toBeVisible();
  await owner.getByRole('button', { name: 'Call next: Sohel' }).click();
  await expect(second.getByText(`It is your turn at ${name}. Serial 3`)).toBeVisible({ timeout: 4000 });
  await second.getByRole('button', { name: 'Open' }).last().click();
  await expect(second.getByRole('alert').filter({ hasText: 'It is your turn' })).toBeVisible();
});

test('after a dropped connection the page catches up', async () => {
  await owner.getByRole('button', { name: 'Did not come: Second Customer' }).click();
  await expect(second.getByText('Did not come')).toBeVisible({ timeout: 4000 });
  await second.context().setOffline(true);
  await owner.getByRole('button', { name: 'Back in queue: Second Customer' }).click();
  await expect(owner.getByRole('button', { name: 'Start: Second Customer' })).toBeVisible();
  await second.waitForTimeout(500);
  await expect(second.getByText('Did not come')).toBeVisible();
  await second.context().setOffline(false);
  await second.reload();
  await expect(second.getByText('Confirmed', { exact: true })).toBeVisible();
});

test('without any live connection, the screen still updates by asking', async () => {
  await second.routeWebSocket(/realtime/, (socket) => socket.close());
  await second.reload();
  await second.waitForTimeout(1500);
  await expect(second.locator('[data-live=true]')).toHaveCount(0);
  await owner.getByRole('button', { name: 'Call next: Sohel' }).click();
  await expect(second.getByRole('alert').filter({ hasText: 'It is your turn' })).toBeVisible({ timeout: 25_000 });
});

test('notifications list, and marking them read', async () => {
  await first.goto('/notifications');
  await expect(first.getByRole('link', { name: /It is your turn/ })).toBeVisible();
  await first.getByRole('button', { name: 'Mark all as read' }).click();
  await expect(first.getByRole('link', { name: 'Notifications', exact: true })).toBeVisible();
  await expect(first.getByRole('button', { name: 'Mark all as read' })).toHaveCount(0);
});

test('changing hours warns before leaving an appointment stranded', async () => {
  await db.query(`with b as (insert into bookings (salon_id, barber_id, mode, status, business_date, customer_name, total_bdt, duration_minutes)
      select $1, id, 'appointment', 'confirmed', salon_business_date($1) + 3, 'Future Guest', 250, 30 from barbers where salon_id = $1 returning id, barber_id, business_date)
    insert into appointment_slots (salon_id, barber_id, booking_id, starts_at, ends_at)
    select $1, barber_id, id, lower(private.barber_window(barber_id, business_date)) + interval '2 hours', lower(private.barber_window(barber_id, business_date)) + interval '150 minutes' from b`, [salonId]);
  await owner.goto(`${biz}/hours`);
  for (const day of ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']) await owner.getByRole('checkbox', { name: `${day}: Open` }).uncheck();
  await owner.getByRole('button', { name: 'Save changes' }).click();
  const dialog = owner.getByRole('dialog');
  await expect(dialog.getByText('Some appointments fall outside these hours')).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await owner.reload();
  await expect(owner.getByRole('checkbox', { name: 'Sunday: Open' })).toBeChecked();
  await owner.getByRole('checkbox', { name: 'Sunday: Open' }).uncheck();
  for (const day of ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']) await owner.getByRole('checkbox', { name: `${day}: Open` }).uncheck();
  await owner.getByRole('button', { name: 'Save changes' }).click();
  await owner.getByRole('button', { name: 'Save anyway' }).click();
  await toast(owner, 'Changes saved');
});

test('the desk is told about bookings nobody recorded', async () => {
  await db.query(`update bookings set status = 'unrecorded', business_date = business_date - 1 where salon_id = $1 and customer_name = 'Second Customer'`, [salonId]);
  await owner.goto(`${biz}/bookings`);
  await owner.getByRole('link', { name: 'Record them' }).click();
  await owner.getByRole('button', { name: 'Finish: Second Customer' }).click();
  await expect(owner.getByText('Completed')).toBeVisible();
  await expect(owner.getByText('earlier bookings are not recorded')).toHaveCount(0);
});

test('live access follows the person, and nothing secret reaches the page', async ({ request }) => {
  expect((await request.get('/api/v1/auth/realtime-token')).status()).toBe(401);
  expect((await request.get('/api/v1/notifications')).status()).toBe(401);
  expect((await request.post('/api/v1/push/deliver')).status()).toBe(200);
  const origin = 'http://localhost:3000';
  const keys = { p256dh: 'p'.repeat(87), auth: 'a'.repeat(22) };
  expect((await first.request.put('/api/v1/push/subscription', { data: { endpoint: 'https://evil.example/x', keys }, headers: { origin } })).status()).toBe(422);
  const key = (await (await first.request.get('/api/v1/push/subscription')).json()).data;
  expect(Object.keys(key)).toEqual(['key']);
  expect((await request.get('/manifest.webmanifest')).status()).toBe(200);
  expect((await request.get('/sw.js')).headers()['content-type']).toContain('javascript');
  const html = await (await first.request.get('/notifications')).text();
  const { rows: [saved] } = await db.query(`select split_part(value, ' ', 2) as secret from private.settings where key = 'push_keys'`);
  expect(html).not.toContain(saved.secret);
  expect(html).not.toContain(process.env.SUPABASE_SECRET_KEY ?? 'service_role');
});

test('phase 3 screens fit every width in both languages', async () => {
  for (const lang of ['en', 'bn']) {
    for (const page of [owner, first]) await page.context().addCookies([{ name: 'locale', value: lang, url: 'http://localhost:3000' }]);
    for (const width of [360, 768, 1280]) {
      for (const [page, path] of [[owner, `${biz}/bookings`], [first, '/notifications'], [first, '/salons']] as const) {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(path);
        const [content, screen] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
        expect(content, `${path} at ${width}px in ${lang}`).toBeLessThanOrEqual(screen!);
      }
    }
  }
});
