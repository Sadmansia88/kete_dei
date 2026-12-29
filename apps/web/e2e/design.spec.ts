import { expect, test, type Page } from '@playwright/test';
import { db, fresh, phone, register, run, toast } from './helpers';

test.describe.configure({ mode: 'serial' });
let owner: Page, visitor: Page;
let biz: string;
const slug = `tools-${run}`;
const name = `Tools ${run}`;

test.beforeAll(async ({ browser }) => {
  await db.query('truncate private.rate_limits');
  [owner, visitor] = await Promise.all([fresh(browser), fresh(browser)]);
  await register(owner, 'Tool Owner', `tools-${run}@ketedei.test`, phone(51));
  const { rows: [salon] } = await db.query(`insert into salons (slug, name, phone, district_id, area, address_line, status) values ($1, $2, '+8801711000088', 18, 'Banani', 'Road 11, House 5', 'approved') returning id`, [slug, name]);
  biz = `/business/${salon.id}`;
  await db.query(`insert into salon_members (salon_id, profile_id, role) select $1, id, 'owner' from auth.users where email = $2`, [salon.id, `tools-${run}@ketedei.test`]);
  await db.query(`insert into business_hours (salon_id, weekday, opens_at, closes_at)
    select $1, d, date_trunc('hour', (now() at time zone 'Asia/Dhaka') - interval '1 hour')::time, date_trunc('hour', (now() at time zone 'Asia/Dhaka') - interval '2 hours')::time from generate_series(0, 6) d`, [salon.id]);
  await db.query(`insert into barbers (salon_id, display_name) values ($1, 'Babul')`, [salon.id]);
});

test('an owner fills a price list in one go; a wrong price stays to be corrected', async () => {
  await owner.goto(`${biz}/services`);
  await owner.getByRole('button', { name: 'Add common services' }).click();
  await owner.getByLabel('Price of Haircut (৳)').fill('২০০');
  await owner.getByLabel('Price of Shave (৳)').fill('80');
  await owner.getByLabel('Price of Facial (৳)').fill('abc');
  await owner.getByRole('button', { name: 'Save prices' }).click();
  await expect(owner.getByLabel('Price of Facial (৳)')).toHaveAttribute('aria-invalid', 'true');
  await owner.getByLabel('Price of Facial (৳)').fill('500');
  await owner.getByRole('button', { name: 'Save prices' }).click();
  await toast(owner, 'Services added');
  for (const c of ['Haircut', 'Shave', 'Facial']) await expect(owner.getByRole('heading', { name: c, exact: true })).toBeVisible();
});

test('a visitor finds the salon from a category and books with a running total', async () => {
  await visitor.goto('/');
  await visitor.getByRole('link', { name: 'Shave', exact: true }).click();
  await visitor.waitForURL('**/salons?category=shave');
  await expect(visitor.getByRole('link', { name: new RegExp(name) })).toBeVisible();
  await visitor.getByRole('navigation', { name: 'Type of service' }).getByRole('link', { name: 'Nails' }).click();
  await expect(visitor.getByRole('link', { name: new RegExp(name) })).toHaveCount(0);
  await expect(visitor.getByText('No salon offers Nails here yet')).toBeVisible();
  await visitor.goto(`/salons/${slug}`);
  await visitor.getByRole('link', { name: 'Book now' }).click();
  await expect(visitor.getByText('Step 1 of 4')).toBeVisible();
  await visitor.getByLabel('Haircut').check();
  await visitor.getByLabel('Shave').check();
  await expect(visitor.getByText('2 chosen, 45 min')).toBeVisible();
  await expect(visitor.getByText('৳280', { exact: true })).toBeVisible();
  await visitor.getByRole('button', { name: 'Continue' }).click();
  await expect(visitor.getByText('Step 2 of 4')).toBeVisible();
});

test('the home search and the serial example work', async () => {
  await visitor.goto('/');
  await expect(visitor.getByRole('contentinfo')).toContainText('Built by S M Sadman Al Siam');
  await expect(visitor.getByText('It is your turn!')).toBeVisible({ timeout: 12_000 });
  await visitor.getByRole('button', { name: 'Play again' }).click();
  await expect(visitor.getByText('It is your turn!')).toHaveCount(0);
  await visitor.getByRole('searchbox').fill(name);
  await visitor.getByRole('button', { name: 'Search' }).click();
  await expect(visitor.getByRole('link', { name: new RegExp(name) })).toBeVisible();
});

test('changing page moves the page and the logo, and respects reduced motion', async ({ browser }) => {
  const moved = (page: Page) => page.evaluate(() => (window as unknown as { moves: string[] }).moves);
  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    const context = await browser.newContext({ reducedMotion });
    await context.addInitScript(() => {
      const moves: string[] = [];
      (window as unknown as { moves: string[] }).moves = moves;
      const animate = Element.prototype.animate;
      Element.prototype.animate = function (...args) { moves.push(this.id || `blade ${this.getAttribute('data-blade')}`); return animate.apply(this, args); };
    });
    const page = await context.newPage();
    await page.goto('/');
    await page.getByRole('link', { name: 'Browse salons' }).click();
    await page.waitForURL('**/salons');
    await expect(page.getByRole('heading', { name: 'Find a salon' })).toBeVisible();
    const once = ['main', 'blade a', 'blade b'];
    await expect.poll(() => moved(page)).toEqual(reducedMotion === 'reduce' ? [] : once);
    await page.goBack();
    await expect(page.getByRole('heading', { name: 'What do you need today?' })).toBeVisible();
    await expect.poll(() => moved(page)).toEqual(reducedMotion === 'reduce' ? [] : [...once, ...once]);
    await expect(page.locator('.load-bar')).toHaveCount(0);
    await context.close();
  }
});

test('a customer sees the line on the slip', async () => {
  await register(visitor, 'Slip Holder', `slip-${run}@ketedei.test`, phone(52));
  const { rows: [{ id: customer }] } = await db.query(`select id from auth.users where email = $1`, [`slip-${run}@ketedei.test`]);
  expect(customer).toBeTruthy();
  for (const walk of ['Rana', 'Jamal']) {
    await owner.goto(`${biz}/bookings`);
    await owner.getByRole('button', { name: 'Add walk-in' }).click();
    await owner.getByLabel('Customer name').fill(walk);
    await owner.getByRole('dialog').getByLabel('Haircut').check();
    await owner.getByRole('dialog').getByRole('button', { name: 'Add walk-in' }).click();
    await expect(owner.getByText(walk)).toBeVisible();
  }
  await visitor.goto(`/book/${slug}`);
  await visitor.getByLabel('Shave').check();
  await visitor.getByRole('button', { name: 'Continue' }).click();
  await visitor.getByRole('link', { name: /Babul/ }).click();
  await visitor.getByRole('link', { name: /Live serial/ }).click();
  await visitor.getByRole('button', { name: 'Confirm booking' }).click();
  await visitor.waitForURL(/\/bookings\/[0-9a-f-]{36}$/);
  await expect(visitor.getByRole('img', { name: 'The line ahead of you: 2' })).toBeVisible();
  if (process.env.SHOTS) {
    await visitor.setViewportSize({ width: 390, height: 844 }); await visitor.waitForTimeout(900); await visitor.screenshot({ path: `${process.env.SHOTS}/ticket.png`, fullPage: true });
    await owner.setViewportSize({ width: 390, height: 844 }); await owner.goto(`${biz}/services`); await owner.waitForTimeout(400); await owner.screenshot({ path: `${process.env.SHOTS}/services.png` });
    await owner.getByRole('button', { name: 'Add common services' }).click(); await owner.waitForTimeout(400); await owner.screenshot({ path: `${process.env.SHOTS}/quick.png` });
    await owner.setViewportSize({ width: 1280, height: 720 });
  }
});

test('public pages fit every width, in both languages and themes', async () => {
  test.setTimeout(120_000);
  const paths = ['/', '/salons', '/salons?category=shave', `/salons/${slug}`, `/book/${slug}`, '/login', '/register'];
  for (const locale of ['en', 'bn']) for (const theme of ['light', 'dark']) {
    await visitor.context().addCookies([{ name: 'locale', value: locale, url: 'http://localhost:3000' }, { name: 'theme', value: theme, url: 'http://localhost:3000' }]);
    for (const width of [360, 1280]) {
      await visitor.setViewportSize({ width, height: 800 });
      for (const path of paths) {
        await visitor.goto(path);
        const [content, screen] = await visitor.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
        expect(content, `${path} at ${width}px in ${locale}, ${theme}`).toBeLessThanOrEqual(screen!);
        if (process.env.SHOTS) await visitor.screenshot({ path: `${process.env.SHOTS}/${locale}-${theme}-${width}-${path.replace(/[^a-z]+/gi, '_')}.png`, fullPage: true });
      }
    }
  }
});
