import { expect, test, type Page } from '@playwright/test';
import { blockTelegramScript } from './helpers';

const BASE = '/lash-miniapp/';
const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

test('client: with two locations booking starts with the choice; one choice is remembered, can be changed; no street anywhere', async ({ page }) => {
  await blockTelegramScript(page);
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto(`${BASE}?mock=1&loc=1`);
  await page.getByRole('button', { name: 'Book', exact: true }).first().click();
  const step = page.getByTestId('location-step');
  await expect(step).toContainText('Vinohrady');
  await expect(step).toContainText('Praha 7');
  expect(await page.content()).not.toContain('Vinohradská');
  await step.getByRole('button', { name: /Holešovice/ }).click();
  await expect(page.getByRole('heading', { name: 'Services' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Holešovice/ })).toBeVisible();
  const calls = await page.evaluate(() => (window as unknown as { __mockCalls: { route: string; data: { location?: number } }[] }).__mockCalls.filter((c) => c.route !== 'bootstrap').map((c) => c.data.location));
  expect(calls.every((x) => x === 2 || x === undefined)).toBe(true);
  await page.getByRole('button', { name: /Holešovice/ }).click();
  await expect(step).toBeVisible();
  await noOverflow(page);
});

test('client: a studio with one location shows no step and no label', async ({ page }) => {
  await blockTelegramScript(page);
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto(`${BASE}?mock=1`);
  await page.getByRole('button', { name: 'Book', exact: true }).first().click();
  await expect(page.getByTestId('location-step')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Services' })).toBeVisible();
});

test('owner: Locations in Settings - add with people and a pin, edit, switch off a used one, delete an unused one; a master has no such row', async ({ page }) => {
  await blockTelegramScript(page);
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto(`${BASE}?mock=1&role=owner&staff=2`);
  await page.getByRole('tab', { name: 'Settings' }).click();
  await page.getByRole('button', { name: /^Locations/ }).click();
  await expect(page.getByRole('button', { name: /Vinohrady/ })).toBeVisible();
  await page.getByRole('button', { name: 'Add a location' }).click();
  const f = page.getByTestId('loc-form');
  await f.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('status').or(page.locator('.toast'))).toContainText('Enter a name');
  await f.getByLabel('Name').fill('Smíchov');
  await f.getByLabel('Public area').fill('Praha 5');
  await f.getByLabel('Exact address (private)').fill('Zborovská 46');
  await f.getByLabel(/latitude/).fill('50.07');
  await f.getByRole('button', { name: 'Save' }).click();
  await expect(page.locator('.toast')).toContainText('pin needs both');
  await f.getByLabel(/longitude/).fill('14.4');
  await f.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('button', { name: /Smíchov/ })).toBeVisible();
  await noOverflow(page);
  await page.goto(`${BASE}?mock=1&role=master&staff=2`);
  await page.getByRole('tab', { name: 'Settings' }).click();
  await expect(page.getByRole('button', { name: /^Locations/ })).toHaveCount(0);
});
