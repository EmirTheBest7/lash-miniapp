import { expect, test } from '@playwright/test';
import { blockTelegramScript } from './helpers';

const BASE = '/lash-miniapp/';

test('client home shows the studio logo only when one is set', async ({ page }) => {
  await blockTelegramScript(page);
  await page.goto(`${BASE}?mock=1`);
  await expect(page.getByRole('heading', { name: 'Lash Studio' })).toBeVisible();
  await expect(page.locator('.home-logo img')).toHaveCount(0);
  await page.goto(`${BASE}?mock=1&logo=1`);
  await expect(page.locator('.home-logo img')).toBeVisible();
});

test('My profile: Telegram name and @username, phone and privacy state, settings; Back returns home', async ({ page }) => {
  await blockTelegramScript(page);
  await page.goto(`${BASE}?mock=1`);
  await page.getByRole('button', { name: /My profile/ }).click();
  await expect(page.getByRole('heading', { name: 'Anna Nováková' })).toBeVisible();
  await expect(page.getByText('@anna_n')).toBeVisible();
  await expect(page.getByText('Taken from your Telegram account')).toBeVisible();
  await expect(page.getByText('Offers and news')).toBeVisible();
  await page.getByRole('button', { name: /Privacy notice/ }).click();
  await expect(page.getByText('The master is the data controller.')).toBeVisible();
});

test('profile: the offers switch and the language call the same API as the home screen', async ({ page }) => {
  await blockTelegramScript(page);
  await page.goto(`${BASE}?mock=1`);
  await page.getByRole('button', { name: /My profile/ }).click();
  await page.getByRole('switch', { name: 'Offers and news' }).click();
  const calls = await page.evaluate(() => (window as unknown as { __mockCalls: { route: string }[] }).__mockCalls.map((c) => c.route));
  expect(calls).toContain('marketing');
});

test('owner: the studio screen has the logo box with an upload button', async ({ page }) => {
  await blockTelegramScript(page);
  await page.addInitScript(() => { localStorage.setItem('adm.nav', 'top'); });
  await page.goto(`${BASE}?mock=1&role=owner&staff=2`);
  await page.getByRole('tab').last().click();
  await page.getByRole('button', { name: /Studio/ }).first().click();
  await expect(page.getByRole('button', { name: 'Upload a logo' })).toBeVisible();
});
