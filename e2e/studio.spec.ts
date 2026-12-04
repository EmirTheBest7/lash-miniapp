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

test('client: master list with Anyone first, a profile sheet over the step that keeps the choices, a missing or broken photo shows the profile icon', async ({ page }) => {
  await blockTelegramScript(page);
  await page.route('https://img.example.test/**', (r) => r.abort());
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto(`${BASE}?mock=1&staff=2`);
  await page.getByRole('button', { name: 'Book', exact: true }).click();
  await page.getByRole('button', { name: /Lash fill/ }).first().click();
  const staff = page.getByTestId('staff');
  await expect(staff.getByRole('button', { name: 'Any' })).toHaveAttribute('aria-pressed', 'true');
  await expect(staff.getByTestId('photo-none')).toHaveCount(2);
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

test('client: the allergy question before the first booking; nothing without consent; skipping stores nothing', async ({ page }) => {
  await blockTelegramScript(page);
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto(`${BASE}?mock=1&intake=new`);
  await page.getByRole('button', { name: 'Book', exact: true }).click();
  await page.getByRole('button', { name: /Lash fill/ }).first().click();
  await page.locator('[data-testid^="slots-"] button').first().click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.getByTestId('health')).toBeVisible();
  const save = page.getByRole('button', { name: 'Save and continue' });
  await page.getByRole('switch', { name: 'Latex' }).click();
  await expect(save).toBeDisabled();
  await page.getByRole('switch', { name: /I agree to the processing/ }).click();
  await expect(save).toBeEnabled();
  await page.getByRole('switch', { name: 'No allergies' }).click();
  await expect(page.getByRole('switch', { name: 'Latex' })).not.toBeChecked();
  await noOverflow(page);
  await save.click();
  await expect(page.getByRole('button', { name: 'Confirm', exact: true })).toBeVisible();
  const calls = await page.evaluate(() => (window as unknown as { __mockCalls: { route: string }[] }).__mockCalls.map((c) => c.route));
  expect(calls).toContain('health/save');
});

test('admin: allergy marker on the calendar, a banner and section on the sheet, and the editable list', async ({ page }) => {
  await open(page);
  await expect(page.getByTestId('ev-11').locator('.ev-health')).toBeVisible();
  await expect(page.getByTestId('ev-12').locator('.ev-noanswer')).toBeVisible();
  await expect(page.getByTestId('ev-13').locator('.ev-health, .ev-noanswer')).toHaveCount(0);
  await page.getByTestId('ev-11').click();
  await expect(page.getByTestId('hl-banner')).toContainText('Latex');
  await page.locator('.sheet-back.open').click({ position: { x: 8, y: 8 } });
  await page.getByRole('tab', { name: 'Services' }).click();
  await page.getByRole('button', { name: 'Allergy list' }).click();
  const ask = page.getByRole('switch', { name: 'Ask clients before their first booking' });
  await expect(ask).not.toBeChecked();
  await ask.click();
  await expect(ask).toBeChecked();
  await page.getByRole('button', { name: 'Add an entry' }).click();
  await page.getByLabel('EN', { exact: true }).fill('Pollen');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('dialog').getByText('Pollen')).toBeVisible();
});

test('admin: records a client\'s allergies from the booking, only after confirming the client agreed', async ({ page }) => {
  await open(page);
  await page.getByTestId('ev-12').click();
  await page.getByTestId('fold-allergy').getByRole('button').first().click();
  await page.getByRole('button', { name: 'Edit the answer' }).click();
  const form = page.getByTestId('allergy-edit');
  await form.getByRole('switch', { name: 'Latex' }).click();
  await expect(form.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
  await form.getByRole('switch', { name: 'The client agreed to this being stored' }).click();
  await form.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByTestId('hl-banner')).toContainText('Latex');
});

const finance = async (page: Page, name: string) => {
  await page.getByRole('tab', { name: 'Settings' }).click();
  await page.getByRole('button', { name: new RegExp('^' + name) }).click();
};

test('finance: earnings and cash apart, the range always visible, a custom range, per person detail and a payout', async ({ page }) => {
  await open(page);
  await finance(page, 'Finance');
  await expect(page.getByTestId('rp-range')).toHaveText('1.11.2026 – 30.11.2026');
  await expect(page.getByTestId('k-studio')).toContainText('600');
  await expect(page.getByTestId('chart')).toContainText('Cash received');
  await noOverflow(page);
  await page.getByRole('button', { name: 'Custom', exact: true }).click();
  await page.getByLabel('From').fill('2026-10-01');
  await page.getByLabel('To', { exact: true }).fill('2026-10-31');
  await expect(page.getByTestId('rp-range')).toHaveText('1.10.2026 – 31.10.2026');
  await expect(page.getByText('Nothing in this period')).toBeVisible();
  await page.getByRole('button', { name: 'This month', exact: true }).click();
  await page.getByRole('button', { name: /^Jana/ }).click();
  await page.getByLabel('Amount, Kč').fill('500');
  await page.getByRole('button', { name: 'Record the payout' }).click();
  await expect(page.getByRole('button', { name: /500.*Jana/ })).toBeVisible();
  await noOverflow(page);
});

test('my earnings: a master sees their share per visit, expected and paid out, and no studio cash', async ({ page }) => {
  await open(page, 'master');
  await finance(page, 'My earnings');
  await expect(page.getByTestId('k-master')).toContainText('1');
  await expect(page.getByTestId('k-cash')).toHaveCount(0);
  await expect(page.getByText('Your share').first()).toBeVisible();
  await expect(page.getByTestId('chart')).not.toContainText('Cash received');
  await noOverflow(page);
});

test('client: two services in one visit: planned back to back, one total, booked in one call', async ({ page }) => {
  await blockTelegramScript(page);
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto(`${BASE}?mock=1`);
  await page.getByRole('button', { name: 'Book', exact: true }).click();
  await page.getByRole('button', { name: /Lash fill/ }).first().click();
  await page.getByRole('button', { name: 'Add another service' }).click();
  await page.getByRole('dialog').getByRole('button', { name: /Lash lift/ }).click();
  await expect(page.getByRole('button', { name: /^Then: Lash lift/ })).toBeVisible();
  await page.locator('[data-testid^="slots-"] button').first().click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.getByTestId('chain')).toContainText('Total');
  await expect(page.getByTestId('chain')).toContainText('12:30');
  await noOverflow(page);
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(page.getByText('Lash fill + Lash lift')).toBeVisible();
  const calls = await page.evaluate(() => (window as unknown as { __mockCalls: { route: string }[] }).__mockCalls.filter((c) => c.route === 'chain/create').length);
  expect(calls).toBe(1);
});

const home = async (page: Page, role = 'owner', lang = 'en') => {
  await blockTelegramScript(page);
  await page.addInitScript(() => { localStorage.setItem('adm.start', 'today'); localStorage.setItem('adm.nav', 'bottom'); });
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto(`${BASE}?mock=1&role=${role}&staff=2&lang=${lang}`);
};

test('Today (owner): what waits, allergy alerts, payments to verify, cash; one tap confirms; the tab bar still has five tabs', async ({ page }) => {
  await home(page);
  await expect(page.getByTestId('today')).toBeVisible();
  await expect(page.getByTestId('adm-bar').getByRole('tab')).toHaveCount(5);
  await expect(page.getByTestId('td-cash')).toContainText('1');
  await expect(page.getByTestId('td-alerts')).toContainText('Eva');
  await expect(page.getByText('Client says paid').first()).toBeVisible();
  await noOverflow(page);
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Confirm', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: /Client questions/ }).click();
  await expect(page.getByRole('heading', { name: 'Open requests' })).toBeVisible();
});

test('Today (master): own day and own earnings, no studio money; fits 320 px in Russian', async ({ page }) => {
  await home(page, 'master', 'ru');
  await expect(page.getByTestId('td-earned')).toBeVisible();
  await expect(page.getByTestId('td-cash')).toHaveCount(0);
  await noOverflow(page);
  expect(await page.evaluate(() => [...document.querySelectorAll('.ab-lb')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent))).toEqual([]);
});

const client = async (page: Page, q: string, w = 360) => {
  await blockTelegramScript(page);
  await page.setViewportSize({ width: w, height: 760 });
  await page.goto(`${BASE}?mock=1${q}`);
};

test('membership card: a new client sees the promise and no voucher line; the newcomer home has no card', async ({ page }) => {
  await client(page, '&loyalty=new');
  await expect(page.getByTestId('mcard')).toHaveCount(0);
  await page.getByRole('tab', { name: 'Profile' }).click();
  const card = page.getByTestId('mcard');
  await expect(card).toContainText('7 visits and you get −10%');
  await expect(card).toContainText('Member since 4.3.2026');
  await expect(card.getByTestId('mc-balance')).toHaveCount(0);
  const box = (await card.boundingBox())!;
  expect(box.width / box.height).toBeCloseTo(1.586, 1);
  await noOverflow(page);
});

test('membership card: voucher balance and service voucher; details open with last four characters and close', async ({ page }) => {
  await client(page, '&returning=1&wallet=1&loyalty=card');
  const card = page.getByTestId('mcard');
  await expect(card.getByTestId('mc-balance')).toContainText('800');
  await expect(card.getByTestId('mc-service')).toContainText('Lash lift');
  await card.click();
  const d = page.getByTestId('card-details');
  await expect(d).toContainText('•••• WXYZ');
  await expect(d).toContainText('voucher −200');
  await d.getByRole('button', { name: 'Done' }).click();
  await expect(page.locator('.sheet.open')).toHaveCount(0);
});

test('membership card: loyalty states and the right plural forms in Russian at 320 px, nothing clipped', async ({ page }) => {
  for (const [n, text] of [['1', 'Ещё 1 визит до −10 %'], ['2', 'Ещё 2 визита до −10 %'], ['5', 'Ещё 5 визитов до −10 %']] as const) {
    await client(page, `&returning=1&wallet=1&loyalty=left&n=${n}&lang=ru`, 320);
    await expect(page.getByTestId('loyalty')).toContainText(text);
    expect(await page.getByTestId('mcard').evaluate((e) => { const c = e.getBoundingClientRect(); return [...e.querySelectorAll('.mc-top, .mc-mid, .mc-loyal, .mc-foot')].every((x) => { const r = x.getBoundingClientRect(); return r.top >= c.top - 0.5 && r.bottom <= c.bottom + 0.5; }) && [...e.querySelectorAll('.mc-loyal span, .mc-kind')].every((x) => x.scrollWidth <= x.clientWidth + 1); })).toBe(true);
    await noOverflow(page);
  }
  await client(page, '&returning=1&loyalty=ready');
  await expect(page.getByTestId('loyalty')).toContainText('You have 10% off');
  await client(page, '&returning=1');
  await expect(page.getByTestId('mcard')).toBeVisible();
  await expect(page.getByTestId('loyalty')).toHaveCount(0);
});

test('membership card: with reduced motion there is no shine and no tilt', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await client(page, '&returning=1&loyalty=card&card=sage');
  await expect(page.getByTestId('mcard')).toHaveClass(/t-sage/);
  expect(await page.locator('.mc-shine').evaluate((e) => getComputedStyle(e).animationName)).toBe('none');
  await page.getByTestId('mcard').hover();
  await page.mouse.down();
  expect(await page.getByTestId('mcard').evaluate((e) => getComputedStyle(e).transform)).toBe('none');
  await page.mouse.up();
});

test('after a booking the app reloads its data, so the membership card is not stale', async ({ page }) => {
  await client(page, '&returning=1&loyalty=card');
  const boots = () => page.evaluate(() => (window as unknown as { __mockCalls: { route: string }[] }).__mockCalls.filter((c) => c.route === 'bootstrap').length);
  await expect(page.getByTestId('mcard')).toBeVisible();
  const before = await boots();
  await page.getByRole('button', { name: 'Book again' }).click();
  await page.locator('[data-testid^="slots-"] button').first().click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect.poll(boots).toBeGreaterThan(before);
});
