import { expect, test, type Page } from '@playwright/test';
import { blockTelegramScript } from './helpers';

const BASE = '/lash-miniapp/';
const open = async (page: Page, role = 'owner') => {
  await blockTelegramScript(page);
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto(`${BASE}?mock=1&role=${role}&staff=2`);
};
const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

test('calendar: status by edge and glyph (not colour alone), payment badges, master initial, and a legend', async ({ page }) => {
  await open(page);
  await expect(page.getByTestId('ev-11')).toHaveClass(/st-confirmed/);
  await expect(page.getByTestId('ev-12')).toHaveClass(/st-pending/);
  await expect(page.getByTestId('ev-11').locator('.ev-pay')).toHaveText('?');
  await expect(page.getByTestId('ev-12').locator('.ev-pay')).toHaveText('Kč');
  await expect(page.getByTestId('ev-13').locator('.ev-pay')).toHaveText('✓');
  await expect(page.getByTestId('ev-13').locator('.ev-who')).toHaveText('E');
  await page.getByRole('button', { name: 'Legend' }).click();
  await expect(page.getByTestId('legend')).toContainText('dashed amber edge');
  await noOverflow(page);
});

test('booking sheet: one primary action per state, folding sections, verify a claimed transfer, add cash, a note', async ({ page }) => {
  await open(page);
  await page.getByTestId('ev-12').click();
  await expect(page.getByTestId('bk-summary')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Confirm', exact: true })).toBeVisible();
  await page.locator('.sheet-back.open').click({ position: { x: 8, y: 8 } });
  await expect(page.locator('.sheet.open')).toHaveCount(0);
  await page.getByTestId('ev-11').click();
  await page.getByRole('button', { name: 'Payment received', exact: true }).first().click();
  const form = page.getByTestId('pay-form');
  await expect(form.getByLabel('Amount, Kč')).toHaveValue('300');
  await form.getByLabel('Sender (optional)').fill('Eva K.');
  await form.getByRole('button', { name: 'Save payment' }).click();
  await expect(page.getByTestId('bk-left')).toHaveText(/700/);
  await page.getByTestId('fold-payments').getByRole('button', { name: 'Add a payment' }).click();
  await page.getByTestId('pay-form').getByLabel('Amount, Kč').fill('5000');
  await page.getByTestId('pay-form').getByRole('button', { name: 'Save payment' }).click();
  await expect(page.getByText('More than is still owed')).toBeVisible();
  await page.getByTestId('pay-form').getByLabel('Amount, Kč').fill('700');
  await page.getByTestId('pay-form').getByRole('button', { name: 'Save payment' }).click();
  await expect(page.getByTestId('bk-left')).toHaveText(/^0/);
  await page.getByTestId('fold-commission').getByRole('button').first().click();
  await expect(page.getByTestId('bk-commission')).toContainText('Studio');
  await page.getByTestId('fold-notes').getByRole('button').first().click();
  await page.getByTestId('fold-notes').getByLabel(/New note/).fill('prefers quiet');
  await page.getByRole('button', { name: 'Add note' }).click();
  await expect(page.getByTestId('fold-notes')).toContainText('prefers quiet');
  await page.getByRole('button', { name: 'Open full screen' }).click();
  await expect(page.locator('.sheet.full')).toBeVisible();
  await noOverflow(page);
});

test('booking sheet for a master: no commission, no notes, no money buttons', async ({ page }) => {
  await open(page, 'master');
  await page.getByTestId('ev-11').click();
  await expect(page.getByTestId('bk-summary')).toBeVisible();
  await expect(page.getByTestId('fold-payments')).toBeVisible();
  await expect(page.getByTestId('fold-commission')).toHaveCount(0);
  await expect(page.getByTestId('fold-notes')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Payment received' })).toHaveCount(0);
});
