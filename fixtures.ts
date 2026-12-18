import { test as base, chromium, type BrowserContext, type Page } from '@playwright/test';
import { PROFILE_DIR } from './env';
import { BoPage } from './pages/bo.page';
import { PosPage } from './pages/pos.page';

type WorkerFixtures = { ctx: BrowserContext };
type TestFixtures = { bo: BoPage; pos: PosPage; ctxTrace: void };

export async function snap(page: Page, name: string) {
  await base.info().attach(name, { body: await page.screenshot(), contentType: 'image/png' });
}

export const test = base.extend<TestFixtures, WorkerFixtures>({
  // One Chrome per worker, with the saved profile (BO session + POS extension + POS login).
  ctx: [
    async ({}, use) => {
      let ctx: BrowserContext;
      try {
        ctx = await chromium.launchPersistentContext(PROFILE_DIR, {
          channel: 'chrome',
          headless: false,
          ignoreDefaultArgs: ['--disable-extensions'],
          viewport: { width: 1600, height: 900 },
        });
      } catch (e) {
        throw new Error(
          'Could not start Chrome with the project profile. If the window opened by "npm run setup" is still open, ' +
            'close it (Chrome allows one process per profile) and run again.\n' + String(e),
        );
      }
      ctx.setDefaultTimeout(20_000);
      ctx.setDefaultNavigationTimeout(60_000);
      await use(ctx);
      await ctx.close();
    },
    { scope: 'worker' },
  ],

  // Trace for every test, attached to the HTML report.
  ctxTrace: [
    async ({ ctx }, use, testInfo) => {
      await ctx.tracing.start({ screenshots: true, snapshots: true });
      await use();
      const file = testInfo.outputPath('trace.zip');
      await ctx.tracing.stop({ path: file });
      await testInfo.attach('trace', { path: file, contentType: 'application/zip' });
    },
    { auto: true },
  ],

  bo: async ({ ctx }, use) => {
    const page = await ctx.newPage();
    await use(new BoPage(page));
    await snap(page, 'BO – final state');
    await page.close();
  },

  pos: async ({ ctx }, use) => {
    const page = await ctx.newPage();
    const pos = new PosPage(page);
    await use(pos);
    await snap(page, 'POS – final state');
    await pos.clearSale().catch(() => {}); // leave the terminal with an empty sale
    await page.close();
  },
});

export { expect } from '@playwright/test';
