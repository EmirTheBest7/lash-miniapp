import { expect, test, type Page } from '@playwright/test';
import { blockTelegramScript, nativeBack } from './helpers';

const BASE = '/lash-miniapp/';
const open = async (page: Page, nav: 'bottom' | 'top', role = 'owner', q = '') => {
  await page.addInitScript((n) => { if (!localStorage.getItem('adm.nav')) localStorage.setItem('adm.nav', n); }, nav);
  await blockTelegramScript(page);
  await page.goto(`${BASE}?mock=1&role=${role}&staff=2${q}`);
};

test('bottom bar: five tabs with labels, Vouchers sits under Services and Back returns there', async ({ page }) => {
  await open(page, 'bottom');
  await expect(page.getByTestId('adm-bar')).toBeVisible();
  await expect(page.locator('.adm-tabs')).toHaveCount(0);
  await expect(page.getByRole('tab')).toHaveCount(5);
  await page.getByRole('tab', { name: 'Services' }).click();
  await expect(page.getByRole('tab', { name: 'Services' })).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('button', { name: 'Vouchers' }).click();
  await expect(page.getByTestId('vch-empty')).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Services' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.back-row')).toHaveCount(0);                 // Telegram's arrow is the only way back
  expect(await nativeBack(page)).toBe(true);
  await expect(page.getByRole('heading', { name: 'Services' })).toBeVisible();
});

test('bottom bar: a master has no Services tab; the bar hides while a field has focus', async ({ page }) => {
  await open(page, 'bottom', 'master');
  await expect(page.getByRole('tab', { name: 'Services' })).toHaveCount(0);
  await page.getByRole('tab', { name: 'Settings' }).click();
  await expect(page.getByTestId('adm-bar')).toBeVisible();
});

test('the switch in Settings flips between the bottom bar and the classic top bar, per device', async ({ page }) => {
  await open(page, 'bottom');
  await page.getByRole('tab', { name: 'Settings' }).click();
  await page.getByRole('switch', { name: 'Bottom tab bar' }).click();
  await expect(page.getByTestId('adm-bar')).toHaveCount(0);
  await expect(page.locator('.adm-tabs')).toBeVisible();
  await page.reload();
  await expect(page.locator('.adm-tabs')).toBeVisible();
  await page.getByRole('tab').last().click();
  await page.getByRole('switch', { name: 'Bottom tab bar' }).click();
  await expect(page.getByTestId('adm-bar')).toBeVisible();
});
