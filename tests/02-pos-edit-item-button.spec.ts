import { test, expect, snap } from '../fixtures';
import { BONUS_ITEM_CODE, GROUP } from '../env';

/**
 * BONUS: add an item with a group to the sale and verify the "עריכת פריט" button.
 * Uses an existing item with the group only (BONUS_ITEM_CODE, default 77005: min 0, max 1).
 * The full path from a freshly created item is covered by 03-e2e.
 */
test.describe('POS: "עריכת פריט" button', () => {
  test.beforeEach(async ({ pos }) => {
    await pos.openSale();
  });

  test('shown after choosing an option, and opens the window with the current choice', async ({ pos }) => {
    await pos.addItem(BONUS_ITEM_CODE);
    await expect(pos.groupDialog).toBeVisible();
    await pos.chooseOption(GROUP.barbecue); // max 1 → the window closes by itself
    await expect(pos.groupDialog).toBeHidden();
    await pos.continuePrepIfOpen();

    await pos.selectLine(BONUS_ITEM_CODE);
    await expect(pos.editItemButton).toBeVisible();
    await snap(pos.page, 'line selected – edit button visible');

    await pos.editItemButton.click();
    await expect(pos.groupDialog).toBeVisible();
    await expect(pos.groupDialog).toContainText(`${GROUP.name}: ${GROUP.barbecue}`);
    await snap(pos.page, 'edit window with current choice');
    await pos.groupDialog.getByRole('button', { name: 'ביטול' }).click();
    await expect(pos.groupDialog).toBeHidden();
    await expect(pos.line(BONUS_ITEM_CODE)).toContainText(GROUP.barbecue);
  });

  test('KNOWN BUG-02 – expected to fail until fixed: shown even when nothing was chosen on the first add', async ({ pos }) => {
    test.info().annotations.push({
      type: 'known bug',
      description: 'BUG-02: the button is shown only when the line has child lines. Expected to fail until fixed.',
    });
    test.fail(); // remove when BUG-02 is fixed – the test will then pass normally

    await pos.addItem(BONUS_ITEM_CODE);
    await expect(pos.groupDialog).toBeVisible();
    await pos.confirmDish(); // "הוספת מנה" without choosing anything (min 0 allows it)
    await pos.continuePrepIfOpen();
    await expect(pos.line(BONUS_ITEM_CODE)).toBeVisible();

    await pos.selectLine(BONUS_ITEM_CODE);
    await snap(pos.page, 'line without choice selected');
    await expect(pos.editItemButton).toBeVisible({ timeout: 5_000 });
  });
});
