import { expect, type Page } from '@playwright/test';
import { BO_URL } from '../env';

export type NewItem = { code: string; name: string; price: number };

export type ItemGroupSettings = { groupName: string; min: number; max: number };

/** BO (back office). Item creation in this environment = "בקשה להקמת פריטים" + approval (no "new item" screen). */
export class BoPage {
  constructor(readonly page: Page) {}

  async open(route = '') {
    await this.page.goto(`${BO_URL}#/${route}`);
    try {
      await expect(this.page.getByRole('button', { name: 'התנתק' })).toBeVisible({ timeout: 30_000 });
    } catch {
      throw new Error('BO is not signed in. Run "npm run setup" and sign in to the BO (with the e-mail code).');
    }
  }

  /** ag-grid may split one row into several DOM rows (pinned columns) – they share row-index. */
  private async clickInGridRow(rowText: string | RegExp, button: string) {
    const row = this.page.locator('[role=row][row-index]').filter({ hasText: rowText }).first();
    await expect(row).toBeVisible();
    const index = await row.getAttribute('row-index');
    await this.page
      .locator(`[role=row][row-index="${index}"]`)
      .getByRole('button', { name: button, exact: true })
      .first()
      .click();
  }

  /** Items → בקשה להקמת פריטים → save. */
  async requestNewItem(item: NewItem) {
    await this.open('new-item-request');
    await this.page.getByPlaceholder('קוד פריט/ברקוד').fill(item.code);
    await this.page.getByPlaceholder('שם פריט').fill(item.name);
    await this.page.getByPlaceholder('מחיר לצרכן').fill(String(item.price));
    await this.page.getByRole('button', { name: 'שמור', exact: true }).first().click();
    await this.page.waitForURL(/#\/item-requests/);
  }

  /** Items → אישור/סירוב לבקשות הקמת פריטים → newest open request → approve all. */
  async approveRequest(code: string) {
    await this.open('merkaz/item-requests');
    await this.clickInGridRow('פתוחה', 'הצגה');
    await expect(this.page.locator('body')).toContainText(`קוד פריט: ${code}`);
    await this.page.getByRole('button', { name: 'בחר את כל הפריטים' }).click();
    await this.page.getByRole('button', { name: 'אישור בקשה' }).click();
    await this.page.waitForURL(/#\/merkaz\/item-requests$/);
  }

  /** Catalog → filter by code → edit. Returns the internal item id. */
  async openItemByCode(code: string): Promise<string> {
    await this.open('catalogs');
    await this.page.locator('#by_code').fill(code);
    await this.page.locator('#by_code').press('Enter');
    await this.clickInGridRow(code, 'עריכה');
    await this.page.waitForURL(/#\/catalog\/items\/\d+\/edit/);
    return this.page.url().match(/items\/(\d+)\/edit/)![1];
  }

  async catalogRow(code: string) {
    await this.open('catalogs');
    await this.page.locator('#by_code').fill(code);
    await this.page.locator('#by_code').press('Enter');
    return this.page.locator('[role=row][row-index]').filter({ hasText: code });
  }

  /** Item edit → ניהול קבוצות → הוסף קבוצה → choose group → min/max → save. Asserts the save request succeeded. */
  async addGroupToOpenItem(g: ItemGroupSettings) {
    await this.page.getByRole('link', { name: 'ניהול קבוצות' }).click();
    await this.page.getByRole('button', { name: 'הוסף קבוצה' }).click();

    const modal = this.page.locator('.modal-container').filter({ hasText: 'בחירת קבוצת פריטים' });
    await expect(modal).toBeVisible();
    await modal.locator('[role=row]').filter({ hasText: g.groupName }).locator('input[type=checkbox]').check();
    await modal.getByRole('button', { name: 'אישור' }).click();
    await expect(modal).toBeHidden();

    await this.page.locator('#min_items_to_choose').fill(String(g.min));
    await this.page.locator('#max_items_to_choose').fill(String(g.max));

    const saved = this.page.waitForResponse(
      (r) => r.url().includes('/bo/items') && r.request().method() !== 'GET',
    );
    await this.page.getByRole('button', { name: 'שמור', exact: true }).first().click();
    expect((await saved).ok(), 'item save request should succeed').toBeTruthy();
  }

  /** Same data the BO screen loads – used to verify what the server actually stored. */
  async itemFromApi(id: string): Promise<any> {
    return this.page.evaluate(async (itemId) => {
      const r = await fetch(`/bo/items/${itemId}`, { headers: { Accept: 'application/json' }, credentials: 'include' });
      const body = await r.json();
      return body.item ?? body;
    }, id);
  }

  /** Full flow: request → approve → add group. Returns the item id. */
  async createItemWithGroup(item: NewItem, g: ItemGroupSettings): Promise<string> {
    await this.requestNewItem(item);
    await this.approveRequest(item.code);
    const id = await this.openItemByCode(item.code);
    await this.addGroupToOpenItem(g);
    return id;
  }

  /** Reports → איתור חשבונית למרכז רשת → invoice → הצג. Retries while the sale syncs from the POS. */
  async openSaleByInvoice(invoice: string) {
    await expect(async () => {
      await this.open('sale-searchs');
      await this.page.locator('#by_invoice_number').fill(invoice);
      await this.page.locator('#by_invoice_number').press('Enter');
      await this.clickInGridRow(invoice, 'הצג');
      await expect(this.page.getByText(`הצגת מכירה - ${invoice}`)).toBeVisible({ timeout: 10_000 });
    }).toPass({ timeout: 90_000, intervals: [5_000] });
  }
}
