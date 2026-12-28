import { expect, test, type Page } from '@playwright/test';
import { db, fresh, phone, register, run, toast } from './helpers';

const name = `Dhanmondi Cuts ${run}`;
const JPEG = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAAA//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AN//Z', 'base64');
test.describe.configure({ mode: 'serial' });
let owner: Page, customer: Page, other: Page;
let salonId: string, slug: string, biz: string;

test.beforeAll(async ({ browser }) => {
  await db.query('truncate private.rate_limits');
  [owner, customer, other] = await Promise.all([fresh(browser), fresh(browser), fresh(browser)]);
  await register(owner, 'Rafiq Owner', `p2-owner-${run}@ketedei.test`, phone(11));
  await register(other, 'Other Person', `p2-other-${run}@ketedei.test`, phone(12));
  const { rows: [user] } = await db.query(`select id from auth.users where email = $1`, [`p2-owner-${run}@ketedei.test`]);
  const { rows: [salon] } = await db.query(`insert into salons (slug, name, phone, district_id, area, address_line, status) values ($1, $2, '+8801711000077', 18, 'Dhanmondi', 'Road 27, House 9', 'approved') returning id, slug`, [`dhanmondi-${run}`, name]);
  salonId = salon.id; slug = salon.slug; biz = `/business/${salonId}`;
  await db.query(`insert into salon_members (salon_id, profile_id, role) values ($1, $2, 'owner')`, [salonId, user.id]);
  await db.query(`insert into salon_verifications (salon_id, contact_name) values ($1, 'Rafiq')`, [salonId]);
  // Open from an hour ago for 23 hours, so the test passes at any time of day.
  await db.query(`insert into business_hours (salon_id, weekday, opens_at, closes_at)
    select $1, d, date_trunc('hour', (now() at time zone 'Asia/Dhaka') - interval '1 hour')::time, date_trunc('hour', (now() at time zone 'Asia/Dhaka') - interval '2 hours')::time from generate_series(0, 6) d`, [salonId]);
  await db.query(`insert into services (salon_id, name, price_bdt, duration_minutes) values ($1, 'Haircut', 250, 30), ($1, 'Shave', 150, 15)`, [salonId]);
});
test.afterAll(() => db.end());

test('a salon without barbers asks for a phone call; the owner adds two barbers', async () => {
  await customer.goto(`/salons/${slug}`);
  await expect(customer.getByText('does not take online bookings yet')).toBeVisible();
  await owner.goto(biz);
  await expect(owner.getByText('Add your barbers so customers can book')).toBeVisible();
  await owner.goto(`${biz}/barbers`);
  await owner.getByRole('button', { name: 'Add barber' }).click();
  const dialog = owner.getByRole('dialog');
  await dialog.getByLabel('Name').fill('Sohel');
  await dialog.getByLabel('Staff account').selectOption({ label: 'Rafiq Owner' });
  await dialog.getByRole('button', { name: 'Add barber' }).click();
  await expect(owner.getByText('Works whenever the salon is open')).toBeVisible();
  await owner.getByRole('button', { name: 'Add barber' }).click();
  await dialog.getByLabel('Name').fill('Kamal');
  await dialog.getByLabel('Does every service').uncheck();
  await dialog.getByLabel('Shave').check();
  await dialog.getByLabel('Works whenever the salon is open').uncheck();
  await dialog.getByLabel('Monday, Break: Opens').fill('08:00');
  await dialog.getByLabel('Monday, Break: Closes').fill('09:00');
  await dialog.getByRole('button', { name: 'Add barber' }).click();
  await expect(dialog.getByText('The break must be inside working hours')).toBeVisible();
  await dialog.getByLabel('Monday, Break: Opens').fill('13:00');
  await dialog.getByLabel('Monday, Break: Closes').fill('14:00');
  await dialog.getByRole('button', { name: 'Add barber' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(owner.getByText('Kamal')).toBeVisible();
});

test('photo and location', async () => {
  await owner.context().grantPermissions(['geolocation'], { origin: 'http://localhost:3000' });
  await owner.context().setGeolocation({ latitude: 23.7461, longitude: 90.3742 });
  await owner.goto(`${biz}/profile`);
  await owner.getByLabel('Choose photo').first().setInputFiles({ name: 'notes.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not a picture') });
  await toast(owner, 'Use a JPG, PNG or WebP photo under 4 MB.');
  const png = await owner.screenshot();
  await owner.getByLabel('Choose photo').first().setInputFiles({ name: 'front.png', mimeType: 'image/png', buffer: png });
  await expect(owner.getByAltText(`Photo of ${name}`)).toBeVisible();
  await owner.getByRole('button', { name: 'Save my current location' }).click();
  await expect(owner.getByRole('link', { name: 'See on map' })).toBeVisible();
  const origin = 'http://localhost:3000';
  expect((await other.request.put(`/api/v1/salons/${salonId}/photo`, { data: JPEG, headers: { origin, 'content-type': 'image/jpeg' } })).status()).toBe(403);
  expect((await owner.request.put(`/api/v1/salons/${salonId}/photo`, { data: '<svg onload=alert(1)>', headers: { origin, 'content-type': 'image/jpeg' } })).status()).toBe(422);
});

test('a visitor finds the salon by name, service and distance', async () => {
  await customer.context().grantPermissions(['geolocation'], { origin: 'http://localhost:3000' });
  await customer.context().setGeolocation({ latitude: 23.75, longitude: 90.37 });
  await customer.goto('/');
  await customer.getByRole('link', { name: 'Browse salons' }).click();
  await customer.getByLabel('Salon, service or area').fill(name);
  await customer.getByLabel('Open now').check();
  await customer.getByRole('button', { name: 'Search' }).click();
  await expect(customer.getByRole('link', { name: new RegExp(name) })).toBeVisible();
  await expect(customer.getByText('From ৳150')).toBeVisible();
  await customer.getByRole('button', { name: 'Near me' }).click();
  await expect(customer.getByText('600 m')).toBeVisible();
  await customer.goto(`/salons?q=${encodeURIComponent('no such salon %')}`);
  await expect(customer.getByText('No salon matches that')).toBeVisible();
});

test('choosing before signing in survives sign-up, and a double click gives one serial', async () => {
  await customer.goto(`/salons/${slug}`);
  await customer.getByRole('link', { name: 'Book now' }).click();
  await customer.getByLabel('Haircut').check();
  await customer.getByRole('button', { name: 'Continue' }).click();
  await expect(customer.getByText('Kamal')).toHaveCount(0); // he only does shaves
  await customer.getByRole('link', { name: /Sohel/ }).click();
  await customer.getByRole('link', { name: /Live serial/ }).click();
  await customer.getByRole('link', { name: 'Sign in to confirm' }).click();
  await expect(customer).toHaveURL(/login\?next=/);
  const email = `p2-customer-${run}@ketedei.test`;
  await register(customer, 'Tanvir Customer', email, phone(13));
  await customer.goto(`/salons/${slug}`);
  await customer.getByRole('link', { name: 'Book now' }).click();
  await customer.getByLabel('Haircut').check();
  await customer.getByRole('button', { name: 'Continue' }).click();
  await customer.getByRole('link', { name: /Sohel/ }).click();
  await customer.getByRole('link', { name: /Live serial/ }).click();
  await expect(customer.getByText('No one waiting')).toBeVisible();
  await customer.getByLabel('Who is this booking for?').fill('Baba');
  await customer.getByRole('button', { name: 'Confirm booking' }).dblclick();
  await customer.waitForURL(/\/bookings\/[0-9a-f-]{36}$/);
  await expect(customer.getByText('For Baba')).toBeVisible();
  const { rows } = await db.query(`select count(*)::int as n from bookings where salon_id = $1`, [salonId]);
  expect(rows[0].n).toBe(1);
});

test('two people see their places, and the salon runs the queue', async () => {
  const mine = customer.url();
  await other.goto(`/book/${slug}`);
  await other.getByLabel('Shave').check();
  await other.getByRole('button', { name: 'Continue' }).click();
  await other.getByRole('link', { name: /Sohel/ }).click();
  await expect(other.getByText('1 waiting')).toBeVisible();
  await other.getByRole('link', { name: /Live serial/ }).click();
  await other.getByRole('button', { name: 'Confirm booking' }).click();
  await other.waitForURL(/\/bookings\/[0-9a-f-]{36}$/);
  const ahead = other.locator('dt', { hasText: 'Ahead of you' }).locator('xpath=following-sibling::dd');
  await expect(ahead).toHaveText('1');
  expect((await other.goto(mine))?.status()).toBe(404);
  await other.goBack();

  await owner.goto(`${biz}/bookings`);
  await expect(owner.getByText('Baba')).toBeVisible();
  await owner.getByRole('button', { name: 'Start: Baba' }).click();
  await expect(owner.getByText('In progress')).toBeVisible();
  await owner.getByRole('button', { name: 'Start: Other Person' }).click();
  await toast(owner, 'This barber is still with a customer.');
  await other.reload();
  await expect(other.locator('dt', { hasText: 'Now serving' }).locator('xpath=following-sibling::dd')).toHaveText('1');
  await owner.getByRole('button', { name: 'Finish: Baba' }).click();
  await expect(owner.getByText('Completed')).toBeVisible();
  await other.reload();
  await expect(ahead).toHaveText('0');
  await customer.reload();
  await expect(customer.getByText('Completed')).toBeVisible();
  await expect(customer.getByRole('button', { name: 'Cancel booking' })).toHaveCount(0);
  await owner.getByRole('button', { name: 'Pause serials: Sohel' }).click();
  await expect(owner.getByText('Serials paused')).toBeVisible();
  await customer.goto(`/book/${slug}`);
  await customer.getByLabel('Haircut').check();
  await customer.getByRole('button', { name: 'Continue' }).click();
  await expect(customer.getByText('Not taking serials right now')).toBeVisible();
});

test('two customers reach for one appointment; the loser picks again, then moves and cancels', async () => {
  const toTime = async (page: Page) => {
    await page.goto(`/book/${slug}`);
    await page.getByLabel('Haircut').check();
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByRole('link', { name: /Sohel/ }).click();
    await page.getByRole('link', { name: /Appointment/ }).click();
    await page.getByRole('navigation', { name: 'Date' }).getByRole('link').nth(2).click();
    await expect(page.getByRole('navigation', { name: 'Date' }).getByRole('link').nth(2)).toHaveAttribute('aria-current', 'date');
    await page.locator('main ul a').nth(8).click();
    await expect(page.getByRole('button', { name: 'Confirm booking' })).toBeVisible();
  };
  await toTime(customer);
  await toTime(other);
  await customer.getByRole('button', { name: 'Confirm booking' }).click();
  await customer.waitForURL(/\/bookings\/[0-9a-f-]{36}$/);
  await other.getByRole('button', { name: 'Confirm booking' }).click();
  await toast(other, 'That time was just taken. Choose another.');
  await expect(other.getByRole('heading', { name: 'Choose a time' })).toBeVisible();
  const before = await customer.locator('header strong').textContent();
  await customer.getByRole('link', { name: 'Change time' }).click();
  await customer.getByLabel('Date').selectOption({ index: 3 });
  await customer.locator('main ul button').nth(3).click();
  await toast(customer, 'Time changed');
  await expect(customer.locator('header strong')).not.toHaveText(before!);
  await customer.getByRole('button', { name: 'Cancel booking' }).click();
  await customer.getByRole('dialog').getByRole('button', { name: 'Cancel booking' }).click();
  await expect(customer.getByText('Cancelled', { exact: true })).toBeVisible();
  await customer.goto('/bookings');
  await expect(customer.getByRole('heading', { name: 'Past' })).toBeVisible();
  await expect(customer.getByRole('link', { name: new RegExp(name) })).toHaveCount(2);
});

test('manual confirmation, holidays that protect bookings, and a reason the customer can read', async () => {
  await owner.goto(`${biz}/hours`);
  await owner.getByLabel('Confirm new appointments automatically').uncheck();
  await toast(owner, 'Changes saved');
  await customer.goto(`/book/${slug}`);
  await customer.getByLabel('Haircut').check();
  await customer.getByRole('button', { name: 'Continue' }).click();
  await customer.getByRole('link', { name: /Sohel/ }).click();
  await customer.getByRole('link', { name: /Appointment/ }).click();
  await customer.getByRole('navigation', { name: 'Date' }).getByRole('link').nth(5).click();
  await expect(customer.getByRole('navigation', { name: 'Date' }).getByRole('link').nth(5)).toHaveAttribute('aria-current', 'date');
  await customer.locator('main ul a').first().click();
  await customer.getByRole('button', { name: 'Confirm booking' }).click();
  await expect(customer.getByText('Waiting for the salon')).toBeVisible();
  const { rows: [b] } = await db.query(`select business_date::text as d from bookings where salon_id = $1 and status = 'pending'`, [salonId]);
  await owner.getByLabel('Date').fill(b.d);
  await owner.getByRole('button', { name: 'Add holiday' }).click();
  await toast(owner, 'Customers are booked for then.');
  await owner.goto(`${biz}/bookings?date=${b.d}`);
  await owner.getByRole('button', { name: 'Confirm: Tanvir Customer' }).click();
  await expect(owner.getByText('Confirmed')).toBeVisible();
  await owner.getByRole('button', { name: 'Cancel: Tanvir Customer' }).click();
  await owner.getByLabel('Reason').fill('Electricity work');
  await owner.getByRole('dialog').getByRole('button', { name: 'Cancel booking' }).click();
  await expect(owner.getByText('Reason: Electricity work')).toBeVisible();
  await customer.reload();
  await expect(customer.getByText('Reason: Electricity work')).toBeVisible();
  await owner.goto(`${biz}/hours`);
  await owner.getByLabel('Date').fill(b.d);
  await owner.getByRole('button', { name: 'Add holiday' }).click();
  await expect(owner.getByRole('button', { name: /Remove holiday/ })).toBeVisible();
});

test('the menu stays in view while the page scrolls', async () => {
  await owner.setViewportSize({ width: 1280, height: 600 });
  await owner.goto(`${biz}/hours`);
  await owner.mouse.move(800, 400);
  await owner.mouse.wheel(0, 2000);
  await expect.poll(() => owner.evaluate(() => window.scrollY)).toBeGreaterThan(200);
  await expect(owner.getByRole('link', { name: 'Overview' })).toBeInViewport();
  await expect(owner.getByRole('link', { name: 'Kete Dei' })).toBeInViewport();
});

test('favourites', async () => {
  await customer.goto(`/salons/${slug}`);
  await customer.getByRole('button', { name: 'Save salon' }).click();
  await expect(customer.getByRole('button', { name: 'Saved' })).toBeVisible();
  await customer.goto('/favourites');
  await expect(customer.getByRole('link', { name: new RegExp(name) })).toBeVisible();
  await customer.goto(`/salons/${slug}`);
  await customer.getByRole('button', { name: 'Saved' }).click();
  await expect(customer.getByRole('button', { name: 'Save salon' })).toBeVisible();
});

test('new screens fit every width in both languages', async () => {
  const { rows: [b] } = await db.query(`select k.id from bookings k join profiles p on p.id = k.customer_id where k.salon_id = $1 and p.full_name = 'Other Person' and k.mode = 'live_serial'`, [salonId]);
  for (const lang of ['en', 'bn']) {
    for (const page of [other, owner]) await page.context().addCookies([{ name: 'locale', value: lang, url: 'http://localhost:3000' }]);
    for (const width of [360, 768, 1280]) {
      for (const [page, paths] of [[other, ['/salons', `/salons/${slug}`, `/book/${slug}`, '/bookings', `/bookings/${b.id}`, '/favourites']], [owner, [`${biz}/bookings`, `${biz}/barbers`, `${biz}/hours`, `${biz}/profile`]]] as const) {
        await page.setViewportSize({ width, height: 800 });
        for (const path of paths) {
          await page.goto(path);
          const [content, screen] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
          expect(content, `${path} at ${width}px in ${lang}`).toBeLessThanOrEqual(screen!);
        }
      }
    }
  }
});
