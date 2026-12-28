import { defineConfig, devices } from '@playwright/test';

const baseURL = process.env['SYSTEM_TEST_FRONTEND_URL'] || 'http://localhost:4200';
const isLocal = process.env['TEST_ENV'] !== 'deploy';

export default defineConfig({
  testDir: './e2e/system-test',
  testMatch: '**/*.e2e-spec.ts',
  fullyParallel: false,
  workers: 1, // Run sequentially so cross-role flows stay deterministic
  retries: 0,
  timeout: 45_000,
  reporter: [
    ['list'],
    ['./e2e/system-test/gsheet-reporter.ts'],
  ],
  ...(isLocal
    ? {
        webServer: {
          command: 'npm start -- --host 127.0.0.1 --port 4200',
          url: baseURL,
          reuseExistingServer: true,
          timeout: 120_000,
        },
      }
    : {}),
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], channel: 'chrome' },
    },
  ],
});
