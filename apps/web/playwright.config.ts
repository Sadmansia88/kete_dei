import { defineConfig, devices } from '@playwright/test';

// Needs the local Supabase stack (`pnpm db:start`) and a production build (`pnpm build`).
export default defineConfig({
  testDir: './e2e',
  workers: 1,
  timeout: 60_000,
  use: { ...devices['Desktop Chrome'], channel: process.env.PLAYWRIGHT_CHANNEL, baseURL: 'http://localhost:3000', locale: 'en-GB', timezoneId: 'Asia/Dhaka', trace: 'retain-on-failure' },
  webServer: { command: 'pnpm start', url: 'http://localhost:3000', reuseExistingServer: true },
});
