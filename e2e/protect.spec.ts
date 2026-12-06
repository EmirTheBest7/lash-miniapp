import { expect, test, type Page } from '@playwright/test';
import { blockTelegramScript } from './helpers';

const BASE = '/lash-miniapp/';
const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
const owner = async (page: Page, q = '', w = 360) => {
  await blockTelegramScript(page);
  await page.setViewportSize({ width: w, height: 780 });
  await page.goto(`${BASE}?mock=1&role=owner&staff=2${q}`);
};

test('owner: Today shows the suspicious alert; the list shows reasons, accounts and status; weak signals are listed too', async ({ page }) => {
  await owner(page);
  await page.getByRole('tab', { name: 'Today' }).click();
  await page.getByRole('button', { name: /Suspicious accounts: 2/ }).click();
  const groups = page.getByTestId('susp-group');
  await expect(groups).toHaveCount(2);
  await expect(groups.first()).toContainText('Same verified phone');
  await expect(groups.first()).toContainText('strong');
  await expect(groups.first()).toContainText('has visits');
  await expect(groups.nth(1)).toContainText('weak');
  await noOverflow(page);
});

test('owner: cluster ban shows a preview, bans only the ticked accounts, offers a 10-minute undo', async ({ page }) => {
  await owner(page);
  await page.getByRole('tab', { name: 'Settings' }).click();
  await page.getByRole('button', { name: /^Protection/ }).click();
  await page.getByRole('button', { name: /Suspicious · 2/ }).click();
  const g = page.getByTestId('susp-group').first();
  await expect(g.getByRole('checkbox', { name: 'Old Client' })).toBeDisabled();
  await g.getByRole('checkbox', { name: 'Anya K.' }).uncheck();
  page.on('dialog', (d) => void d.accept());
  await g.getByTestId('susp-ban').click();
  await expect(page.getByTestId('susp-group')).toHaveCount(1);
  const calls = await page.evaluate(() => (window as unknown as { __mockCalls: { route: string; data: { ids?: number[]; confirm?: boolean } }[] }).__mockCalls.filter((c) => c.route === 'admin/protect/cluster'));
  expect(calls[0]!.data.ids).toEqual([21]);
  expect(calls[1]!.data.confirm).toBe(true);
  await page.getByRole('button', { name: /Undo the last ban/ }).click();
  await expect(page.getByRole('button', { name: /Undo the last ban/ })).toHaveCount(0);
});

test('owner: protection rules are validated in their range and the mode can be switched; a master has no such screens', async ({ page }) => {
  await owner(page);
  await page.getByRole('tab', { name: 'Settings' }).click();
  await page.getByRole('button', { name: /^Protection/ }).click();
  await page.getByTestId('ap_vel_hour').fill('0');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.locator('.toast')).toContainText('whole number from 1 to 20');
  await page.getByTestId('ap_vel_hour').fill('5');
  await page.getByRole('button', { name: 'Save' }).click();
  await page.getByRole('switch', { name: 'New clients: approval + deposit' }).click().catch(() => page.getByLabel('New clients: approval + deposit').click());
  await noOverflow(page);
  await blockTelegramScript(page);
  await page.goto(`${BASE}?mock=1&role=master&staff=2`);
  await page.getByRole('tab', { name: 'Settings' }).click();
  await expect(page.getByRole('button', { name: /^Protection/ })).toHaveCount(0);
});

test('client: a restriction shows the reason and how to resolve it, politely; a banned client sees a neutral line', async ({ page }) => {
  await blockTelegramScript(page);
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto(`${BASE}?mock=1&returning=1&standing=deposit`);
  await expect(page.getByTestId('standing')).toContainText('Because of 2 missed visits, a deposit is required.');
  await page.goto(`${BASE}?mock=1&returning=1&standing=max`);
  await expect(page.getByTestId('standing')).toContainText('maximum of 4 active bookings');
  await page.goto(`${BASE}?mock=1&returning=1&standing=banned`);
  await expect(page.getByTestId('standing')).toContainText('not available');
  for (const lang of ['cs', 'ru', 'uk']) {
    await page.goto(`${BASE}?mock=1&returning=1&standing=approval&lang=${lang}`);
    await expect(page.getByTestId('standing')).not.toContainText('ap.s_');
    await expect(page.getByTestId('standing')).toContainText('3');
  }
});
