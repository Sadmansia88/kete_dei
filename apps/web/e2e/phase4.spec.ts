import { expect, test, type Page } from '@playwright/test';
import { db, fresh, phone, register, run, signIn, toast } from './helpers';

const name = `Mirpur Chair ${run}`;
test.describe.configure({ mode: 'serial' });
let owner: Page, customer: Page, visitor: Page, admin: Page;
let biz: string, slug: string;
const stat = (page: Page, label: string) => page.locator('dt', { hasText: label }).locator('xpath=following-sibling::dd').first();

test.beforeAll(async ({ browser }) => {
  await db.query('truncate private.rate_limits');
  [owner, customer, visitor, admin] = await Promise.all([fresh(browser), fresh(browser), fresh(browser), fresh(browser)]);
  await register(owner, 'Money Owner', `p4-owner-${run}@ketedei.test`, phone(41));
  await register(customer, 'Farhan Kabir', `p4-customer-${run}@ketedei.test`, phone(42));
  slug = `mirpur-${run}`;
  const { rows: [salon] } = await db.query(`insert into salons (slug, name, phone, district_id, area, address_line, status) values ($1, $2, '+8801711000099', 18, 'Mirpur', 'Section 10, House 5', 'approved') returning id`, [slug, name]);
  biz = `/business/${salon.id}`;
  await db.query(`insert into salon_members (salon_id, profile_id, role) select $1, id, 'owner' from auth.users where email = $2`, [salon.id, `p4-owner-${run}@ketedei.test`]);
  await db.query(`insert into business_hours (salon_id, weekday, opens_at, closes_at)
    select $1, d, date_trunc('hour', (now() at time zone 'Asia/Dhaka') - interval '1 hour')::time, date_trunc('hour', (now() at time zone 'Asia/Dhaka') - interval '2 hours')::time from generate_series(0, 6) d`, [salon.id]);
  await db.query(`insert into services (salon_id, name, price_bdt, duration_minutes) values ($1, 'Haircut', 250, 30)`, [salon.id]);
  await db.query(`insert into barbers (salon_id, display_name) values ($1, 'Shuvo')`, [salon.id]);
  await signIn(admin, 'admin@ketedei.test', 'KeteDei-dev-2026');
  await admin.waitForURL('**/admin');
});

test('after the service, staff record the money and can undo a mistake', async () => {
  await customer.goto(`/book/${slug}`);
  await customer.getByLabel('Haircut').check();
  await customer.getByRole('button', { name: 'Continue' }).click();
  await customer.getByRole('link', { name: /Shuvo/ }).click();
  await customer.getByRole('link', { name: /Live serial/ }).click();
  await customer.getByRole('button', { name: 'Confirm booking' }).click();
  await customer.waitForURL(/\/bookings\/[0-9a-f-]{36}$/);
  await expect(customer.getByRole('heading', { name: 'How was your visit?' })).toHaveCount(0);
  await owner.goto(`${biz}/bookings`);
  await owner.getByRole('button', { name: 'Start: Farhan Kabir' }).click();
  await owner.getByRole('button', { name: 'Finish: Farhan Kabir' }).click();
  await expect(owner.getByText('Not paid yet')).toBeVisible();
  const record = async (amount: string) => {
    await owner.getByRole('button', { name: 'Record payment: Farhan Kabir' }).click();
    await owner.getByLabel('Amount received (৳)').fill(amount);
    await owner.getByRole('dialog').getByRole('button', { name: 'Record payment' }).click();
  };
  await record('২৫০০');
  await expect(owner.getByText('Paid ৳2,500, cash')).toBeVisible();
  await owner.getByRole('button', { name: 'Cancel payment record: Farhan Kabir' }).click();
  await owner.getByRole('dialog').getByRole('button', { name: 'Cancel payment record' }).click();
  await expect(owner.getByText('Not paid yet')).toBeVisible();
  await record('250');
  await expect(owner.getByText('Paid ৳250, cash')).toBeVisible();
  await customer.reload();
  await expect(customer.getByText('Paid ৳250, cash')).toBeVisible();
  const detail = customer.url();
  await customer.goto('/bookings');
  await expect(customer.getByText('Paid ৳250, cash')).toBeVisible();
  await customer.goto(detail);
});

test('the owner sees the same money in revenue, customers and overview', async () => {
  await owner.goto(biz);
  await expect(stat(owner, 'Received')).toHaveText('৳250');
  await owner.getByRole('link', { name: 'Revenue' }).click();
  await expect(owner.getByText('৳250', { exact: true }).first()).toBeVisible();
  await expect(stat(owner, 'Completed visits')).toHaveText('1');
  await expect(owner.getByRole('row', { name: /Shuvo 1 ৳250/ })).toBeVisible();
  await owner.getByText('Show as a table').click();
  await expect(owner.getByRole('row')).toHaveCount(8 + 2 + 2);
  await owner.getByRole('group', { name: 'Received each day' }).focus();
  await owner.keyboard.press('ArrowLeft');
  await expect(owner.getByRole('status').filter({ hasText: '৳250' })).toBeVisible();
  await owner.getByRole('link', { name: 'Customers', exact: true }).click();
  await expect(owner.getByRole('listitem').filter({ hasText: 'Farhan Kabir' })).toContainText('৳250');
});

test('the customer reviews the visit, and visitors see it', async () => {
  await customer.getByRole('button', { name: 'Post review' }).click();
  await expect(customer.getByText('Choose 1 to 5 stars')).toBeVisible();
  await customer.getByRole('radio', { name: '4 out of 5' }).check({ force: true });
  await customer.getByLabel('What should others know?').fill('Clean shop, on time.');
  await customer.getByRole('button', { name: 'Post review' }).click();
  await expect(customer.getByRole('heading', { name: 'Your review' })).toBeVisible();
  await visitor.goto(`/salons/${slug}`);
  await expect(visitor.getByText('Clean shop, on time.')).toBeVisible();
  await expect(visitor.getByText('Farhan K.')).toBeVisible();
  await expect(visitor.getByText('Farhan Kabir')).toHaveCount(0);
  await visitor.goto(`/salons?q=${encodeURIComponent(name)}`);
  await expect(visitor.getByText('1 review')).toBeVisible();
  await owner.goto('/notifications');
  await owner.getByRole('link', { name: /New review from Farhan Kabir/ }).click();
  await expect(owner.getByText('Clean shop, on time.')).toBeVisible();
});

test('a complaint reaches the admin and the answer comes back', async () => {
  await customer.getByRole('button', { name: 'Report a problem' }).click();
  await customer.getByLabel('What happened?').fill('I was charged more than the listed price.');
  await customer.getByRole('button', { name: 'Send report' }).click();
  await expect(customer.getByRole('heading', { name: 'Your report: New' })).toBeVisible();
  await admin.goto('/admin/complaints');
  const item = admin.getByRole('article').filter({ hasText: name });
  await item.getByRole('button', { name: 'Resolve' }).click();
  await admin.getByRole('dialog').getByRole('button', { name: 'Resolve' }).click();
  await expect(admin.getByText('Fill this in')).toBeVisible();
  await admin.getByLabel('Answer to the customer').fill('The salon has returned the difference.');
  await admin.getByRole('dialog').getByRole('button', { name: 'Resolve' }).click();
  await expect(item).toHaveCount(0);
  await customer.reload();
  await expect(customer.getByText('The salon has returned the difference.')).toBeVisible();
});

test('the admin hides a review and brings it back', async () => {
  await admin.goto('/admin/reviews');
  const item = admin.getByRole('listitem').filter({ hasText: name });
  await item.getByRole('button', { name: 'Hide: Farhan K.' }).click();
  await expect(item).toHaveCount(0);
  await visitor.goto(`/salons/${slug}`);
  await expect(visitor.getByText('No reviews yet')).toBeVisible();
  await admin.goto('/admin/reviews?status=hidden');
  await item.getByRole('button', { name: 'Show again: Farhan K.' }).click();
  await expect(item).toHaveCount(0);
});

test('plans and fees: the fee form counts months, and the owner sees the paid date', async () => {
  await admin.goto('/admin/subscriptions');
  await admin.getByRole('button', { name: 'Add plan' }).click();
  await admin.getByLabel('Plan name').fill(`Basic ${run}`);
  await admin.getByLabel('Price per month (৳)').fill('500');
  await admin.getByRole('button', { name: 'Save changes' }).click();
  await admin.getByRole('button', { name: `Record fee: ${name}` }).click();
  await admin.getByLabel('Plan', { exact: true }).selectOption({ label: `Basic ${run}, ৳500 a month` });
  await admin.getByLabel('Months').fill('3');
  await expect(admin.getByLabel('Fee received (৳)')).toHaveValue('1500');
  await admin.getByRole('dialog').getByRole('button', { name: 'Record fee' }).click();
  await expect(admin.getByRole('listitem').filter({ hasText: name })).toContainText('Paid until');
  await owner.goto(biz);
  await expect(owner.getByText(new RegExp(`Basic ${run} · Paid until`))).toBeVisible();
});

test('admin overview, bookings, reports, download and activity log show it', async () => {
  await admin.goto('/admin?days=1');
  await expect(stat(admin, 'Verified salons')).not.toHaveText('0');
  await admin.goto(`/admin/bookings?q=${encodeURIComponent(name)}`);
  await expect(admin.getByRole('listitem').filter({ hasText: 'Farhan Kabir' })).toContainText('Received: ৳250');
  await admin.goto('/admin/reports');
  await expect(admin.getByRole('row').filter({ hasText: name })).toContainText('৳1,500');
  const csv = await admin.request.get('/admin/reports/csv?days=7');
  expect(csv.headers()['content-type']).toContain('text/csv');
  expect(await csv.text()).toContain(`${name},Mirpur,Verified,1,1,0,0,250,4,1,1500,Basic ${run},`);
  await admin.goto('/admin/audit?type=payments');
  await expect(admin.getByText('status: paid → cancelled').first()).toBeVisible();
});

test('platform settings take effect at once', async () => {
  const save = async (open: boolean, notice: string) => {
    await admin.goto('/admin/settings');
    await admin.getByLabel('Accept new salons').setChecked(open);
    await admin.getByLabel('Notice on every page (English)').fill(notice);
    await admin.getByLabel('Support phone').fill(open ? '' : '01711-000123');
    await admin.getByRole('button', { name: 'Save changes' }).click();
    await toast(admin, 'Changes saved');
  };
  await save(false, 'Closed for Eid on Friday');
  try {
    await visitor.goto('/');
    await expect(visitor.getByText('Closed for Eid on Friday')).toBeVisible();
    await expect(visitor.getByRole('link', { name: '01711-000123' })).toBeVisible();
    await customer.goto('/business/new');
    await customer.getByLabel('Salon name (English)').fill('Too Late');
    await customer.getByLabel('Salon phone').fill('01711000055');
    await customer.getByLabel('District').selectOption({ label: 'Dhaka' });
    await customer.getByLabel('Area or thana').fill('Banani');
    await customer.getByLabel('Street address').fill('Road 11, House 40');
    await customer.getByRole('button', { name: 'Send for verification' }).click();
    await toast(customer, 'New salon registration is closed for now.');
  } finally { await save(true, ''); }
});

test('nobody else reaches money or admin pages', async () => {
  const pages = ['', '/bookings', '/reports', '/reports/csv', '/reviews', '/complaints', '/subscriptions', '/settings', '/audit'].map((p) => `/admin${p}`);
  for (const p of pages) expect((await owner.request.get(p)).status(), p).toBe(404);
  for (const p of ['/revenue', '/customers', '/reviews']) expect((await customer.request.get(`${biz}${p}`)).status(), p).toBe(404);
  await db.query(`insert into salon_members (salon_id, profile_id, role) select $1, id, 'receptionist' from auth.users where email = $2`, [biz.split('/').pop(), `p4-customer-${run}@ketedei.test`]);
  // The loading screen is sent first, so these answer 200 and then show "not found". What matters is that no figures arrive.
  for (const p of ['/revenue', '/customers']) {
    await customer.goto(`${biz}${p}`);
    await expect(customer.getByRole('heading', { name: 'We could not find that page' })).toBeVisible();
    expect(await customer.content()).not.toContain('৳250');
  }
  await customer.goto(`${biz}/bookings`);
  await expect(customer.getByText('Paid ৳250, cash')).toBeVisible();
  await expect(customer.getByRole('link', { name: 'Revenue' })).toHaveCount(0);
  await expect(customer.getByRole('button', { name: /Cancel payment record/ })).toHaveCount(0);
});

test('phase 4 screens fit every width in both languages', async () => {
  test.setTimeout(120_000);
  const own = ['', '/revenue', '/revenue?days=90', '/customers', '/reviews', '/bookings'].map((p) => `${biz}${p}`);
  const all = ['', '/bookings', '/reports', '/reviews', '/complaints?status=resolved', '/subscriptions', '/settings', '/audit'].map((p) => `/admin${p}`);
  for (const locale of ['en', 'bn']) for (const [page, paths] of [[owner, [...own, `/salons/${slug}`]], [admin, all]] as const) {
    await page.context().addCookies([{ name: 'locale', value: locale, url: 'http://localhost:3000' }]);
    for (const width of [360, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      for (const path of paths) {
        await page.goto(path);
        const [content, screen] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
        expect(content, `${path} at ${width}px in ${locale}`).toBeLessThanOrEqual(screen!);
        if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${locale}-${width}-${path.replace(/[^a-z0-9]+/gi, '_').slice(-32)}.png`, fullPage: true });
      }
    }
  }
});
