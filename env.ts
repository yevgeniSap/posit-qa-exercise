import path from 'path';

export const BO_URL = process.env.BO_URL ?? 'https://staging.valu.co.il/bo';
export const POS_URL = process.env.POS_URL ?? 'https://staging.valu.co.il/versions/latest/?/pos';
export const POS_HOME_URL = POS_URL.replace(/\?\/pos$/, '?/homepage');

/** Chrome profile that keeps the BO session, the POS login and the Valu POS extension. Must be an English path. */
export const PROFILE_DIR = process.env.PROFILE_DIR ?? path.resolve(__dirname, 'chrome-profile');

/** Existing group in the test company: "בחר רוטב" (barbecue / chili / aioli, 0 ₪ each). */
export const GROUP = {
  name: 'בחר רוטב',
  barbecue: 'רוטב ברביקיו',
  chili: "רוטב צ'ילי",
};

/** Item used by the POS bonus test: has the group above only (min 0, max 1). Override with BONUS_ITEM_CODE. */
export const BONUS_ITEM_CODE = process.env.BONUS_ITEM_CODE ?? '77005';

/** Unique numeric item code per run (item codes are entered manually in the item-creation request). */
export function uniqueItemCode(): string {
  return '9' + String(Math.floor(Date.now() / 1000)).slice(-7);
}
