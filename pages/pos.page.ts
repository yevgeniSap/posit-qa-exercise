import { expect, type Locator, type Page } from '@playwright/test';
import { POS_HOME_URL, POS_URL } from '../env';

/** POS (cash register). Runs in Chrome with the Valu POS extension (persistent profile). */
export class PosPage {
  readonly search: Locator;
  readonly groupDialog: Locator;
  readonly prepDialog: Locator;
  readonly alert: Locator;
  readonly total: Locator;

  constructor(readonly page: Page) {
    this.search = page.locator('#pos-search-field');
    this.groupDialog = page.locator('#item-with-groups-dialog');
    this.prepDialog = page.locator('#prep-instructions-dialog');
    this.alert = page.locator('#alert-dialog[open]');
    this.total = page.locator('#pos-sale-info-total');
  }

  /** Visible action button by exact text (the DOM also holds many hidden buttons with the same text). */
  action(name: string): Locator {
    return this.page.locator('button:visible').filter({ hasText: new RegExp(`^\\s*${name}\\s*$`) });
  }

  get editItemButton() {
    return this.action('עריכת פריט');
  }

  /** Root line of an item in the sale (its child lines – group choices / paid add-ons – are inside it). */
  line(code: string): Locator {
    return this.page
      .locator('#pos-unique-id .root-row')
      .filter({ has: this.page.locator('.code', { hasText: new RegExp(`^\\s*${code}\\s*$`) }) });
  }

  async approveAlert() {
    const approve = this.alert.locator('[data-approve-button]');
    try {
      await approve.click({ timeout: 5_000 });
    } catch {
      // Some messages (e.g. "לא נמצא פריט") are covered by the search overlay – click the element directly.
      await approve.dispatchEvent('click');
    }
    await expect(this.alert).toBeHidden();
  }

  /** Open the sale screen (from anywhere) and make sure the sale is empty. */
  async openSale() {
    await this.page.goto(POS_URL);
    const home = this.page.locator('#homepage-pos-button');
    try {
      await expect(this.search.or(home)).toBeVisible({ timeout: 60_000 });
    } catch {
      throw new Error('POS is not signed in. Run "npm run setup", sign in to the POS (terminal 5507230) and choose a cashier.');
    }
    if (await home.isVisible()) await home.click();
    await expect(this.search).toBeVisible();
    await this.clearSale();
  }

  async clearSale() {
    const rows = this.page.locator('#pos-unique-id .root-row');
    while ((await rows.count()) > 0) {
      await rows.first().locator('.item-details').first().click();
      await this.action('מחק שורה').click();
      await this.approveAlert();
    }
  }

  /** Home → עדכון מידע → רענון כל המידע → "עדכון הושלם". Required after every BO change. */
  async refreshAllData() {
    await this.page.goto(POS_HOME_URL);
    await this.page.locator('#homepage-db-update-button').click();
    await this.page.locator('#stats-button-reload-data').click();
    await expect(this.alert).toContainText('עדכון הושלם', { timeout: 180_000 });
    await this.approveAlert();
    // The POS reloads itself after the update.
    await expect(this.page.locator('#homepage-pos-button')).toBeVisible({ timeout: 60_000 });
  }

  async addItem(code: string) {
    await this.search.fill(code);
    await this.search.press('Enter');
  }

  /**
   * Add an item that has groups. Returns true when the group window opened,
   * false when the POS answered "לא נמצא פריט" (the item is not in the local catalog yet).
   */
  async addItemWithGroups(code: string): Promise<boolean> {
    await this.addItem(code);
    await expect(this.groupDialog.or(this.alert)).toBeVisible();
    if (await this.groupDialog.isVisible()) return true;
    await expect(this.alert).toContainText('לא נמצא פריט');
    await this.approveAlert();
    return false;
  }

  async chooseOption(name: string) {
    await this.groupDialog.locator('.menu-item-btn').filter({ hasText: name }).click();
  }

  async confirmDish() {
    await this.groupDialog.getByRole('button', { name: 'הוספת מנה' }).click();
    await expect(this.groupDialog).toBeHidden();
  }

  /** Remove an already chosen option inside the group window (the X next to it). */
  async removeChosen(name: string) {
    await this.groupDialog.locator('.table-row').filter({ hasText: name }).locator('.delete').click();
  }

  /** Items with "open prep window automatically" open it after adding – continue without changes. */
  async continuePrepIfOpen() {
    try {
      await this.prepDialog.waitFor({ state: 'visible', timeout: 2_000 });
    } catch {
      return;
    }
    await this.prepDialog.getByRole('button', { name: 'הבא' }).click();
    await expect(this.prepDialog).toBeHidden();
  }

  async selectLine(code: string) {
    await this.line(code).locator('.item-details').first().click();
  }

  async totalAmount(): Promise<number> {
    return Number((await this.total.innerText()).replace(/[^\d.]/g, ''));
  }

  /** מזומן → שלם הכל (exact amount). Handles the printer warning this environment shows after every sale. */
  async payCashExact() {
    await this.page.locator('#pos-sale-open-payment-cash').click();
    await this.page.getByRole('button', { name: 'שלם הכל' }).click();
    try {
      await this.alert.waitFor({ state: 'visible', timeout: 5_000 });
    } catch {
      await this.action('אישור').first().click();
      await this.alert.waitFor({ state: 'visible', timeout: 15_000 }).catch(() => {});
    }
    if (await this.alert.isVisible()) await this.approveAlert();
  }

  /** Number of the newest invoice in "חשבוניות קודמות". */
  async lastInvoiceNumber(): Promise<string> {
    await this.page.goto(POS_URL);
    const home = this.page.locator('#homepage-pos-button');
    await expect(this.search.or(home)).toBeVisible({ timeout: 60_000 });
    if (await home.isVisible()) await home.click();
    await this.page.locator('#pos-tab-old-receipts').click();
    const first = this.page.getByText(/^\d{7}$/).first();
    await expect(first).toBeVisible();
    const invoice = (await first.innerText()).trim();
    await this.page.locator('#pos-tab-sale').click();
    return invoice;
  }
}
