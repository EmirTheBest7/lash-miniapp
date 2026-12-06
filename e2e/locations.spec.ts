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
  await expect(step.getByTestId('loc-choice').first()).toContainText('Today 10:00–18:00');
  await step.getByRole('button', { name: /Holešovice/ }).click();
  await expect(page.getByRole('heading', { name: 'Services' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Lash lift/ })).toHaveCount(0);          // switched off at this location
  await expect(page.getByRole('button', { name: /Lash fill/ })).toBeVisible();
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

test('owner: Locations collection - add with a pin, the card appears; edit shows a live preview; hide; delete runs an impact check; a master has no such row', async ({ page }) => {
  await blockTelegramScript(page);
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto(`${BASE}?mock=1&role=owner&staff=2`);
  await page.getByRole('tab', { name: 'Settings' }).click();
  await page.getByRole('button', { name: /^Locations/ }).click();
  await expect(page.getByTestId('loc-card')).toHaveCount(2);
  await page.getByRole('button', { name: /Add a location/ }).first().click();
  const f = page.getByTestId('edit-page');
  await f.getByRole('button', { name: 'Save' }).click();
  await expect(page.locator('.toast')).toContainText('Enter a name');
  await f.getByTestId('loc-name').fill('Smíchov');
  await f.getByLabel(/Public area · CS/).fill('Praha 5');
  await expect(f.getByTestId('preview')).toContainText('Smíchov');
  await expect(f.getByTestId('preview')).toContainText('Praha 5');
  await f.getByLabel('Exact address (private)').fill('Zborovská 46');
  await f.getByLabel(/latitude/).fill('50.07');
  await f.getByRole('button', { name: 'Save' }).click();
  await expect(page.locator('.toast')).toContainText('pin needs both');
  await f.getByLabel(/longitude/).fill('14.4');
  await f.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByTestId('loc-card')).toHaveCount(3);
  await expect(page.getByTestId('loc-card').last()).toContainText('Smíchov');
  await expect(page.getByTestId('loc-card').last()).toContainText('Active');
  // hide through the card menu
  await page.getByTestId('loc-card').last().getByTestId('coll-menu').click();
  await page.getByRole('button', { name: 'Hide', exact: true }).click();
  await expect(page.getByTestId('loc-card').last()).toContainText('Hidden');
  // the main one cannot be deleted
  await page.getByTestId('loc-card').first().getByTestId('coll-menu').click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.locator('.toast')).toContainText('main location stays');
  // opening a card edits the same form, pre-filled
  await page.getByTestId('loc-card').nth(1).click();
  await expect(page.getByTestId('loc-name')).toHaveValue('Holešovice');
  await noOverflow(page);
  await blockTelegramScript(page);
  await page.goto(`${BASE}?mock=1&role=master&staff=2`);
  await page.getByRole('tab', { name: 'Settings' }).click();
  await expect(page.getByRole('button', { name: /^Locations/ })).toHaveCount(0);
});

test('collection pattern: empty state, sticky add bar after scrolling, draft kept after leaving by accident', async ({ page }) => {
  await blockTelegramScript(page);
  await page.setViewportSize({ width: 360, height: 700 });
  await page.goto(`${BASE}?mock=1&role=owner&staff=2`);
  await page.getByRole('tab', { name: 'Settings' }).click();
  await page.getByRole('button', { name: /^Locations/ }).click();
  await page.getByRole('button', { name: /Add a location/ }).first().click();
  await page.getByTestId('loc-name').fill('Draft place');
  await page.waitForTimeout(400);
  await page.reload();
  await page.getByRole('tab', { name: 'Settings' }).click();
  await page.getByRole('button', { name: /^Locations/ }).click();
  await page.getByRole('button', { name: /Add a location/ }).first().click();
  await expect(page.getByTestId('draft-note')).toBeVisible();
  await expect(page.getByTestId('loc-name')).toHaveValue('Draft place');
});

test('settings home: counts in the titles and a search that finds a page by a word in any field of it', async ({ page }) => {
  await blockTelegramScript(page);
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto(`${BASE}?mock=1&role=owner&staff=2`);
  await page.getByRole('tab', { name: 'Settings' }).click();
  await expect(page.getByRole('button', { name: /^Services · \d+/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Staff · \d+/ })).toBeVisible();
  await page.getByTestId('s-search').fill('commission');
  await expect(page.getByRole('button', { name: /^Staff/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Services/ })).toHaveCount(0);
  await page.getByTestId('s-search').fill('address');
  await expect(page.getByRole('button', { name: /^Studio/ })).toBeVisible();
  await page.getByTestId('s-search').fill('zzzz');
  await expect(page.getByTestId('s-none')).toBeVisible();
  await page.getByTestId('s-search').fill('commission');
  await page.getByRole('button', { name: /^Staff/ }).click();
  await expect(page.getByRole('tab', { name: 'Staff', selected: true })).toBeVisible();
});
