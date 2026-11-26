import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  timeout: 30_000,
  retries: 0,
  workers: 1,
  use: {
    baseURL: 'http://localhost:5000',
    headless: true,
  },
  webServer: {
    command: 'node server/index.js',
    port: 5000,
    reuseExistingServer: !process.env.CI,
    timeout: 20_000,
  },
});
