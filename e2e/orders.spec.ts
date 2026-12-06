import { expect, test, type Page } from '@playwright/test';
import { blockTelegramScript } from './helpers';

const BASE = '/lash-miniapp/';
const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
const client = async (page: Page, q = '', w = 360) => {
  await blockTelegramScript(page);
  await page.setViewportSize({ width: w, height: 780 });
  await page.goto(`${BASE}?mock=1&returning=1&next=1${q}`);
};
const staff = async (page: Page, q = '') => {
  await blockTelegramScript(page);
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto(`${BASE}?mock=1&role=owner&staff=2${q}`);
};

test('client: Bookings > visit > Order details shows SS and VS to copy, the money, each payment (initiated / verified) and a timeline', async ({ page }) => {
  await client(page, '&visit=1');
  await page.getByRole('tab', { name: 'Bookings' }).click();
  await page.locator('.cell').filter({ hasText: 'Lash fill' }).first().click();
  await page.getByRole('button', { name: 'Order details' }).click();
  const o = page.getByTestId('order-sheet');
  await expect(o.getByTestId('ord-ss')).toHaveText('1000427');
  await expect(o.getByTestId('ord-visit-ss')).toHaveText('2000125');
  await expect(o.getByTestId('ord-vs')).toHaveText('9000015');
  await expect(o.getByTestId('ord-status')).toHaveText('Partly paid');
  await expect(o.getByTestId('ord-open')).toContainText('630');
  await expect(o).toContainText('Verified');
  await expect(o).toContainText('Initiated');
  await expect(o.getByTestId('ord-timeline')).toContainText('Payment verified');
  await noOverflow(page);
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => undefined);
  await o.getByTestId('ord-ss').click();
  await expect(o.getByRole('status').first()).toHaveText('Copied');
});

test('client: Card operation detail names the order and the client number', async ({ page }) => {
  await client(page);
  await page.getByRole('tab', { name: 'Card' }).click();
  await page.locator('[data-testid="op"][data-type="payment"][data-status="done"]').first().click();
  await expect(page.getByTestId('op-ss')).toHaveText('1000427');
  await expect(page.getByTestId('op-vs')).toHaveText('9000015');
});

test('staff: Orders list - rows with SS, client, price, paid / open and a status; search by SS, filter by status; tap opens the booking with the order', async ({ page }) => {
  await staff(page);
  await page.getByRole('tab', { name: 'Settings' }).click();
  await page.getByRole('button', { name: /^Orders/ }).click();
  const rows = page.getByTestId('ord-row');
  await expect(rows).toHaveCount(3);
  await expect(rows.first()).toContainText('Eva');
  await expect(rows.first().locator('.op-chip').first()).toBeVisible();
  const ss = (await rows.first().getAttribute('data-ss'))!;
  await page.getByTestId('ord-search').fill(ss);
  await expect(rows).toHaveCount(1);
  await page.getByTestId('ord-search').fill('nobody');
  await expect(page.getByTestId('ord-empty')).toBeVisible();
  await page.getByTestId('ord-search').fill('');
  await page.getByRole('button', { name: 'Unpaid', exact: true }).click();
  await expect(rows.first()).toHaveAttribute('data-status', 'unpaid');
  await rows.first().click();
  await expect(page.getByTestId('order-block')).toBeVisible();
  await expect(page.getByTestId('ord-ss')).toHaveText(/^1\d{6}$/);
  await expect(page.getByTestId('ord-vs')).toHaveText(/^9\d{6}$/);
  await noOverflow(page);
});

test('staff: the calendar header search opens the orders list', async ({ page }) => {
  await staff(page);
  await page.getByTestId('cal-search').click();
  await expect(page.getByTestId('ord-search')).toBeVisible();
});

test('staff: Orders list at 320 px in Russian and Czech does not overflow', async ({ page }) => {
  for (const lang of ['ru', 'cs']) {
    await blockTelegramScript(page);
    await page.setViewportSize({ width: 320, height: 760 });
    await page.goto(`${BASE}?mock=1&role=owner&staff=2&lang=${lang}`);
    await page.getByTestId('cal-search').click();
    await expect(page.getByTestId('ord-row').first()).toBeVisible();
    await noOverflow(page);
  }
});

test('finance page: what needs attention, the last 30 days, latest payments and refunds with SS/VS and the account to return to; links open payments and orders (status preset)', async ({ page }) => {
  await staff(page);
  await page.getByRole('tab', { name: 'Settings' }).click();
  await page.getByRole('button', { name: /^Finance/ }).click();
  const f = page.getByTestId('finance');
  await expect(f.getByTestId('fin-verify')).toHaveText('2');
  await expect(f.getByTestId('fin-return')).toHaveText('1');
  await expect(f).toContainText('SS 1000427');
  await expect(f).toContainText('1234567/2010');
  await noOverflow(page);
  await f.getByRole('button', { name: /Money to return/ }).click();
  await expect(page.getByTestId('ord-search')).toBeVisible();
  await expect(page.getByRole('button', { name: 'To return' })).toHaveAttribute('aria-pressed', 'true');
});
