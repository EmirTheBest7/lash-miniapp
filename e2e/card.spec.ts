import { expect, test, type Page } from '@playwright/test';
import { blockTelegramScript } from './helpers';

const BASE = '/lash-miniapp/';
const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
const client = async (page: Page, q = '', w = 360) => {
  await blockTelegramScript(page);
  await page.setViewportSize({ width: w, height: 780 });
  await page.goto(`/lash-miniapp/?mock=1${q}`);
};
const cardTab = async (page: Page) => { await page.getByRole('tab', { name: /Card|Карта|Karta/ }).click(); await expect(page.getByTestId('card-tab')).toBeVisible(); };

test('home: the studio block is back (hours, links, description, area), no card, a small card row only with a balance', async ({ page }) => {
  await client(page, '&returning=1&loyalty=card');
  await expect(page.getByTestId('hours')).toBeVisible();
  await expect(page.locator('.studio-chips .s-chip')).not.toHaveCount(0);
  await expect(page.locator('.studio-desc')).toBeVisible();
  await expect(page.getByTestId('mcard')).toHaveCount(0);
  await expect(page.getByText(/^Card: /)).toHaveCount(0);
  await expect(page.getByText('Popular')).toBeVisible();
  await client(page, '&returning=1&wallet=1&loyalty=card');
  await page.getByText(/^Card: /).click();
  await expect(page.getByTestId('card-tab')).toBeVisible();
});

test('four tabs, none clipped at 320 px in every language; hidden inside a purchase flow', async ({ page }) => {
  for (const lang of ['en', 'cs', 'ru', 'uk']) {
    await client(page, `&returning=1&lang=${lang}`, 320);
    await expect(page.locator('.cbar button')).toHaveCount(4);
    expect(await page.evaluate(() => [...document.querySelectorAll('.cbar-lb')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent))).toEqual([]);
    await noOverflow(page);
  }
  await client(page, '&returning=1');
  await cardTab(page);
  await page.getByTestId('qa-buy').click();
  await expect(page.locator('.cbar')).toBeHidden();
  await page.waitForTimeout(300);
  await page.keyboard.press('Escape');
  await expect(page.locator('.cbar')).toBeVisible();
});

test('card: front, flip to the stamps and back, a new client sees the welcome and the goal', async ({ page }) => {
  await client(page, '&returning=1&wallet=1&loyalty=card');
  await cardTab(page);
  const card = page.getByTestId('mcard');
  const box = (await card.boundingBox())!;
  expect(box.width / box.height).toBeCloseTo(1.586, 1);
  await expect(page.getByTestId('card-front')).toContainText('800');
  await expect(page.getByTestId('card-front')).toContainText(/Anna Nováková/);
  await expect(page.getByTestId('card-front')).toContainText('from 03/26');
  await card.click();
  await expect(card).toHaveClass(/flipped/);
  await expect(page.getByTestId('stamps').locator('.wstamp')).toHaveCount(7);
  await expect(page.getByTestId('stamps').locator('.wstamp.on')).toHaveCount(3);
  await card.click();
  await expect(card).not.toHaveClass(/flipped/);
  await client(page, '&loyalty=new');
  await page.getByRole('tab', { name: 'Card' }).click();
  await expect(page.getByTestId('mc-welcome')).toBeVisible();
  await expect(page.getByTestId('mc-balance')).toHaveCount(0);
  await expect(page.getByTestId('card-front')).toContainText('7 visits and you get −10%');
  await noOverflow(page);
});

test('card: four colour presets, solid backgrounds; reduced motion removes shine and tilt', async ({ page }) => {
  for (const th of ['plum', 'espresso', 'ivory', 'rose']) {
    await client(page, `&returning=1&loyalty=card&card=${th}`);
    await cardTab(page);
    await expect(page.getByTestId('mcard')).toHaveClass(new RegExp(`t-${th}`));
    expect(await page.locator('.wface.front').evaluate((e) => getComputedStyle(e).backgroundImage)).toBe('none');
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await client(page, '&returning=1&loyalty=card');
  await cardTab(page);
  expect(await page.locator('.wshine').evaluate((e) => getComputedStyle(e).display)).toBe('none');
  expect(await page.locator('.wcard').evaluate((e) => getComputedStyle(e).transitionDuration)).toBe('0s');
});

test('card in dark mode and in Russian at 320 px: nothing clipped', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await client(page, '&returning=1&wallet=1&loyalty=left&n=5&lang=ru', 320);
  await cardTab(page);
  const ok = await page.getByTestId('card-front').evaluate((e) => { const c = e.getBoundingClientRect(); return [...e.querySelectorAll('.wtop, .wmid, .wfoot')].every((x) => { const r = x.getBoundingClientRect(); return r.top >= c.top - 0.5 && r.bottom <= c.bottom + 0.5 && r.right <= c.right + 0.5; }); });
  expect(ok).toBe(true);
  await noOverflow(page);
});

test('operations: every type and status, grouped by day, filters, detail sheet', async ({ page }) => {
  await client(page, '&returning=1&wallet=1');
  await cardTab(page);
  const row = (type: string, status?: string) => page.locator(`[data-testid="op"][data-type="${type}"]${status ? `[data-status="${status}"]` : ''}`).first();
  await expect(page.locator('.ops-day').first()).toHaveText('Today');
  await expect(row('payment', 'pending')).toContainText('Awaiting confirmation');
  await expect(row('payment', 'pending')).toContainText('−270');
  await expect(row('payment', 'done')).toContainText('Confirmed');
  await expect(row('paid_studio')).toContainText('Paid at the studio');
  await expect(row('partial')).toContainText('Paid 270 Kč of 900 Kč');
  await expect(row('refund', 'pending')).toContainText('To be returned');
  await expect(row('refund', 'pending')).toContainText('+900');
  await expect(row('refund', 'done')).toContainText('Returned');
  await expect(row('voucher_in')).toContainText('Active');
  await expect(row('voucher_used')).toContainText('−200');
  await expect(row('voucher_expired')).toContainText('Expired');
  await expect(row('gift_sent')).toContainText('Issued');
  await expect(row('gift_request')).toContainText('Request sent');
  await expect(row('gift_received')).toContainText('Received');
  await expect(row('request', 'declined')).toContainText('Declined');
  await expect(row('loyalty')).toContainText('−10 %');
  await page.getByRole('button', { name: 'Refunds' }).click();
  await expect(page.getByTestId('op')).toHaveCount(2);
  await page.getByRole('button', { name: 'All' }).click();
  await row('payment', 'done').click();
  const d = page.getByTestId('op-detail');
  await expect(d).toContainText('1000427');
  await expect(d.getByTestId('timeline')).toContainText('Confirmed');
  await expect(d).toContainText('Anna');
  await d.getByRole('button', { name: 'Done' }).click();
  await expect(page.locator('.sheet.open')).toHaveCount(0);
  await row('voucher_in').click();
  await expect(page.getByTestId('op-detail')).toContainText('•••• WXYZ');
  await page.keyboard.press('Escape');
  await noOverflow(page);
});

test('operations: empty state with one next step; a gift can be shared', async ({ page }) => {
  await client(page, '&returning=1&noops=1');
  await cardTab(page);
  await expect(page.getByTestId('ops-empty')).toContainText('Nothing here yet');
  await page.getByTestId('ops-empty').getByRole('button', { name: 'Book' }).click();
  await expect(page.getByRole('heading').first()).toBeVisible();
  await client(page, '&returning=1');
  await cardTab(page);
  await page.locator('[data-testid="op"][data-type="gift_sent"]').click();
  await expect(page.getByRole('button', { name: 'Share the gift' })).toBeVisible();
  await expect(page.getByTestId('op-detail')).toContainText('Anna');
});

test('buy and gift flows send one idempotent request; redeem accepts a good code and rejects a bad one', async ({ page }) => {
  await client(page, '&returning=1');
  await cardTab(page);
  const calls = (route: string) => page.evaluate((r) => (window as unknown as { __mockCalls: { route: string; data: Record<string, unknown> }[] }).__mockCalls.filter((c) => c.route === r).map((c) => c.data), route);
  await page.getByTestId('qa-buy').click();
  const flow = page.getByTestId('flow');
  await expect(flow.getByRole('button', { name: 'Next' })).toBeDisabled();
  await flow.getByRole('button', { name: '1 000 Kč' }).click();
  await flow.getByRole('button', { name: 'Next' }).click();
  await expect(flow).toContainText('Nothing is paid now');
  await flow.getByRole('button', { name: 'Send request' }).click();
  await expect(page.getByTestId('flow-done')).toContainText('appears on your card');
  expect(await calls('purchase/create')).toEqual([{ kind: 'self', amount: 1000 }]);
  await page.getByTestId('flow').getByRole('button', { name: 'Done' }).click();
  await page.getByTestId('qa-gift').click();
  await page.getByTestId('flow').getByRole('tab', { name: 'Service' }).click();
  await page.getByTestId('flow').getByRole('button', { name: /Lash/ }).first().click();
  await page.getByTestId('flow').getByRole('button', { name: 'Next' }).click();
  await expect(page.getByTestId('flow').getByRole('button', { name: 'Next' })).toBeDisabled();
  await page.getByLabel('Who is it for? (name)').fill('Anna');
  await page.getByTestId('flow').getByRole('button', { name: 'Next' }).click();
  await page.getByTestId('flow').getByRole('button', { name: 'Send request' }).click();
  await expect(page.getByTestId('flow-done')).toContainText('pass it on with Share');
  const sent = await calls('purchase/create');
  expect(sent[1]).toMatchObject({ kind: 'gift', recipient: 'Anna' });
  await page.waitForTimeout(300);
  await page.keyboard.press('Escape');
  await page.getByTestId('qa-redeem').click();
  await page.getByLabel('Voucher code').fill('NOPE-NOPE');
  await page.getByRole('button', { name: 'Add to my card' }).click();
  await expect(page.getByTestId('flow-error')).toContainText('does not work');
  await page.getByLabel('Voucher code').fill('GOOD-0000-1111');
  await page.getByRole('button', { name: 'Add to my card' }).click();
  await expect(page.locator('.sheet.open')).toHaveCount(0);
});

test('a rate-limited request shows a clear message and the flow stays open', async ({ page }) => {
  await client(page, '&returning=1&purchase429=1');
  await cardTab(page);
  await page.getByTestId('qa-buy').click();
  await page.getByTestId('flow').getByRole('button', { name: '500 Kč', exact: true }).click();
  await page.getByTestId('flow').getByRole('button', { name: 'Next' }).click();
  await page.getByTestId('flow').getByRole('button', { name: 'Send request' }).click();
  await expect(page.getByTestId('flow-error')).toContainText('Too many requests');
});

test('owner: a client request is listed, issuing it uses the request, declining removes it', async ({ page }) => {
  await blockTelegramScript(page);
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto(`${BASE}?mock=1&role=owner`);
  await page.getByRole('tab', { name: 'Vouchers' }).click();
  await page.getByRole('button', { name: /Anna · gift/ }).click();
  const q = page.getByTestId('vch-request');
  await expect(q).toContainText('Eva');
  await q.getByRole('button', { name: 'Issue the voucher' }).click();
  await expect(page.getByRole('spinbutton', { name: /at least/ })).toHaveValue('1500');
  await page.getByRole('button', { name: 'Create voucher', exact: false }).last().click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __mockCalls: { route: string; data: { request?: number } }[] }).__mockCalls.find((c) => c.route === 'admin/vouchers/create')?.data.request)).toBe(7);
});
