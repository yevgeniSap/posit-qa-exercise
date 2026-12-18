import { test, expect, snap } from '../fixtures';
import { GROUP, uniqueItemCode } from '../env';

/**
 * E2E (mirrors E2E-01 in the test document):
 * BO: create item with group → POS: refresh → sell with a choice → edit the choice → cash
 * → BO: the invoice shows the final state of the sale.
 * Avoids item discounts (BUG-09 freezes the POS after payment).
 */
test('E2E: item created in BO, edited in POS before payment, invoice correct in BO', async ({ bo, pos }) => {
  test.setTimeout(10 * 60_000); // includes waiting for the catalog sync (BUG-08)
  const item = { code: uniqueItemCode(), name: `PW e2e ${Date.now()}`, price: 50 };
  let invoice = '';

  await test.step('BO: create the item with the group', async () => {
    const id = await bo.createItemWithGroup(item, { groupName: GROUP.name, min: 0, max: 1 });
    const saved = await bo.itemFromApi(id);
    expect(saved.item_item_groups?.[0]?.name).toBe(GROUP.name);
  });

  await test.step('POS: refresh all data until the new item arrives (BUG-08: the server catalog is not rebuilt immediately)', async () => {
    const started = Date.now();
    let refreshes = 0;
    await expect(async () => {
      refreshes++;
      await pos.refreshAllData();
      await pos.openSale();
      expect(
        await pos.addItemWithGroups(item.code),
        `item ${item.code} is not in the POS after "רענון כל המידע" – see BUG-08`,
      ).toBe(true);
    }).toPass({ timeout: 5 * 60_000, intervals: [30_000] });
    test.info().annotations.push({
      type: 'BUG-08 – sync delay',
      description: `the new item reached the POS after ${refreshes} refresh(es), ${Math.round((Date.now() - started) / 1000)}s after the first one`,
    });
  });

  await test.step('POS: choose barbecue', async () => {
    await expect(pos.groupDialog).toBeVisible();
    await expect(pos.groupDialog).toContainText(item.name);
    await pos.chooseOption(GROUP.barbecue);
    await expect(pos.groupDialog).toBeHidden();
    await pos.continuePrepIfOpen();
    await expect(pos.line(item.code)).toContainText(GROUP.barbecue);
    expect(await pos.totalAmount()).toBe(item.price);
  });

  await test.step('POS: edit before payment – barbecue → chili', async () => {
    await pos.selectLine(item.code);
    await expect(pos.editItemButton).toBeVisible();
    await pos.editItemButton.click();
    await expect(pos.groupDialog).toContainText(`${GROUP.name}: ${GROUP.barbecue}`); // opens with the current choice
    await pos.removeChosen(GROUP.barbecue);
    await pos.chooseOption(GROUP.chili);
    await pos.confirmDish();
    const line = pos.line(item.code);
    await expect(line).toContainText(GROUP.chili);
    await expect(line).not.toContainText(GROUP.barbecue);
    expect(await pos.totalAmount()).toBe(item.price);
    await snap(pos.page, 'sale after edit');
  });

  await test.step('POS: pay cash (exact amount)', async () => {
    await pos.payCashExact();
    invoice = await pos.lastInvoiceNumber();
    expect(invoice).toMatch(/^\d{7}$/);
  });

  await test.step('BO: the invoice shows the final state', async () => {
    await bo.openSaleByInvoice(invoice);
    const body = bo.page.locator('body');
    await expect(body).toContainText(item.code);
    await expect(body).toContainText(GROUP.chili);
    await expect(body).not.toContainText(GROUP.barbecue);
    await expect(body).toContainText(new RegExp(`סכום:\\s*${item.price}(\\.0+)?\\b`));
    await snap(bo.page, `BO invoice ${invoice}`);
  });
});
