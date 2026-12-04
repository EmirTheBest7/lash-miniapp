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

test('client: master list with Anyone first, a profile sheet over the step that keeps the choices, a broken photo shows initials', async ({ page }) => {
  await blockTelegramScript(page);
  await page.route('https://img.example.test/**', (r) => r.abort());
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto(`${BASE}?mock=1&staff=2`);
  await page.getByRole('button', { name: 'Book', exact: true }).click();
  await page.getByRole('button', { name: /Lash fill/ }).first().click();
  const staff = page.getByTestId('staff');
  await expect(staff.getByRole('button', { name: 'Any' })).toHaveAttribute('aria-pressed', 'true');
  await expect(staff.getByTestId('photo-initials')).toHaveCount(2);
  await staff.getByRole('button', { name: 'Profile: Eva' }).click();
  await expect(page.getByTestId('profile-view')).toContainText('Certified');
  await page.getByRole('button', { name: 'Choose' }).click();
  await expect(staff.getByRole('button', { name: 'Eva', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await noOverflow(page);
});

test('client: starting from a person shows only their services and keeps them chosen', async ({ page }) => {
  await blockTelegramScript(page);
  await page.goto(`${BASE}?mock=1&staff=2`);
  await page.getByRole('button', { name: 'Our team' }).click();
  await page.getByRole('button', { name: /Eva/ }).click();
  await page.getByRole('button', { name: 'Choose' }).click();
  await expect(page.getByRole('button', { name: /Lash fill/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Lash lift/ })).toHaveCount(0);
  await page.getByRole('button', { name: /Lash fill/ }).click();
  await expect(page.getByTestId('staff').getByRole('button', { name: 'Eva', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('team: cards, public profile with a checked photo and preview, commission with a live preview in whole crowns', async ({ page }) => {
  await open(page);
  await page.getByRole('tab', { name: 'Staff' }).click();
  await page.getByTestId('staff-2').click();
  await page.getByRole('tab', { name: 'Profile' }).click();
  await page.getByLabel('Photo address (https)').fill('https://img.example.test/page');
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Check the photo' }).click();
  await expect(page.getByText('Not a PNG, JPEG or WebP picture')).toBeVisible();
  await page.getByLabel('Photo address (https)').fill('https://img.example.test/eva.png');
  await page.getByRole('button', { name: 'Check the photo' }).click();
  await page.getByLabel('Title').fill('Lifting expert');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Saved')).toBeVisible();
  await page.getByRole('button', { name: 'Preview as clients see it' }).click();
  await expect(page.getByTestId('profile-view')).toContainText('Lifting expert');
  await page.locator('.sheet-back.open').click({ position: { x: 8, y: 8 } });
  await page.getByRole('tab', { name: 'Commission' }).click();
  await page.getByRole('switch', { name: 'The studio takes a share' }).click();
  await page.getByLabel('Studio share, %').fill('33,33');
  await expect(page.getByTestId('cm-preview')).toContainText(/600.*1\s?200.*1\s?800/);
  await noOverflow(page);
});
