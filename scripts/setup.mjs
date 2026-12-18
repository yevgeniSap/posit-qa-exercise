// One-time setup: opens Chrome with the project profile so you can
//  1) install the Valu POS extension, 2) sign in to the BO (with the e-mail code),
//  3) sign in to the POS and choose a cashier. Close the browser when done.
import { chromium } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PROFILE_DIR = process.env.PROFILE_DIR ?? path.join(root, 'chrome-profile');
const BO_URL = process.env.BO_URL ?? 'https://staging.valu.co.il/bo';
const POS_URL = 'https://staging.valu.co.il';
const EXTENSION_URL = 'https://chromewebstore.google.com/detail/valu-pos/cmocchjblapfodknpnamoiebikflhobo';

if (/[^\x00-\x7F]/.test(PROFILE_DIR)) {
  console.error(`The profile path must be in English (Chrome will not start otherwise): ${PROFILE_DIR}`);
  process.exit(1);
}

const ctx = await chromium.launchPersistentContext(PROFILE_DIR, {
  channel: 'chrome',
  headless: false,
  ignoreDefaultArgs: ['--disable-extensions'],
  viewport: null,
  args: ['--start-maximized'],
});

const ext = ctx.pages()[0] ?? (await ctx.newPage());
await ext.goto(EXTENSION_URL);
await (await ctx.newPage()).goto(BO_URL);
await (await ctx.newPage()).goto(POS_URL);

console.log(`
Chrome is open with the test profile (${PROFILE_DIR}). In it:
  1. Tab 1: install the "Valu POS" extension ("Add to Chrome").
  2. Tab 2: sign in to the BO and enter the code sent by e-mail. Check that "בדיקות QA" is shown at the top.
  3. Tab 3: reload after installing the extension, sign in to the POS (terminal 5507230),
     wait for "עדכון הושלם", choose a cashier (קופאי → עובד כללי).
  4. Close the browser window. The session is kept in the profile.

Then run:  npx playwright test
`);

await new Promise((resolve) => ctx.on('close', resolve));
console.log('Setup saved.');
