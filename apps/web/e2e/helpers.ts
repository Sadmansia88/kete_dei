import { expect, type Browser, type Page } from '@playwright/test';
import pg from 'pg';

const MAILBOX = 'http://127.0.0.1:54324'; // Mailpit, started by the Supabase CLI
export const PASSWORD = 'a-long-password-1';
export const run = Date.now();
export const db = new pg.Pool({ connectionString: process.env.DATABASE_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres' });

export const fresh = async (browser: Browser) => (await browser.newContext()).newPage();
export const toast = (page: Page, text: string) => expect(page.getByText(text).last()).toBeVisible();

export async function emailLink(to: string, path: string) {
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

export async function register(page: Page, name: string, email: string, phone: string) {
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
export async function signIn(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}
export const phone = (n: number) => `019${String((run + n) % 1e8).padStart(8, '0')}`;

