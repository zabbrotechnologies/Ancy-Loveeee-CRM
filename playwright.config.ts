import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  timeout: 30_000,
  retries: 0,
  workers: 1,
  use: {
    baseURL: 'http://localhost:5173',
    headless: true,
  },
  webServer: {
    command: 'npm --prefix frontend run dev',
    port: 5173,
    reuseExistingServer: !process.env.CI,
    timeout: 20_000,
  },
});
