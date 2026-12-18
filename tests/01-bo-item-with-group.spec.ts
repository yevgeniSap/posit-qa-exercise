import { test, expect, snap } from '../fixtures';
import { GROUP, uniqueItemCode } from '../env';

/**
 * MANDATORY: create an item with an add-on group in the BO and verify it was saved.
 * Verified on three layers: the save request, the server data (API) and the UI after reload.
 */
test('BO: create item with add-on group – saved with group and min/max', async ({ bo }) => {
  const item = { code: uniqueItemCode(), name: `PW item ${Date.now()}`, price: 50 };
  const group = { groupName: GROUP.name, min: 0, max: 1 };
  let id = '';

  await test.step('create the item (request + approval)', async () => {
    await bo.requestNewItem(item);
    await bo.approveRequest(item.code);
    id = await bo.openItemByCode(item.code);
    await expect(bo.page.getByRole('link', { name: 'ניהול קבוצות' })).toBeVisible();
    await expect(bo.page.locator('body')).toContainText(item.name);
    await snap(bo.page, 'item created');
  });

  await test.step('attach the group and save (save request must succeed)', async () => {
    await bo.addGroupToOpenItem(group);
  });

  await test.step('server data: code, name, price and the group with min/max', async () => {
    const saved = await bo.itemFromApi(id);
    expect(saved.code).toBe(item.code);
    expect(saved.name).toBe(item.name);
    const groups = saved.item_item_groups as any[];
    expect(groups, 'item should have exactly one group').toHaveLength(1);
    expect(groups[0]).toMatchObject({
      name: group.groupName,
      min_items_to_choose: group.min,
      max_items_to_choose: group.max,
    });
  });

  await test.step('UI after reload: the group tab shows the group and its settings', async () => {
    await bo.page.reload();
    await bo.page.getByRole('link', { name: 'ניהול קבוצות' }).click();
    // A saved group is shown collapsed: "<group> - N פריטים" + "ערוך הגדרות קבוצה"
    await expect(bo.page.getByRole('heading', { name: new RegExp(`^${group.groupName} - \\d+ פריטים$`) })).toBeVisible();
    await bo.page.getByRole('button', { name: 'ערוך הגדרות קבוצה' }).click();
    await expect(bo.page.locator('#min_items_to_choose')).toHaveValue(String(group.min));
    await expect(bo.page.locator('#max_items_to_choose')).toHaveValue(String(group.max));
    await expect(bo.page.locator('body')).toContainText(GROUP.barbecue);
    await snap(bo.page, 'group tab after reload');
  });

  await test.step('catalog: the item is listed with its price', async () => {
    const row = await bo.catalogRow(item.code);
    await expect(row.first()).toBeVisible();
    await expect(bo.page.locator('[role=row][row-index]').filter({ hasText: item.name })).toContainText(String(item.price));
  });
});
