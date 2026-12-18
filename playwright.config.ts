import { defineConfig } from '@playwright/test';

/**
 * All tests share ONE persistent Chrome profile (see fixtures.ts):
 *  - the BO session (signed in once, with the e-mail OTP, by `npm run setup`)
 *  - the Valu POS extension and the POS terminal login
 * The POS allows a single session per terminal, so tests run one at a time.
 */
export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 5 * 60_000,
  expect: { timeout: 15_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
});
