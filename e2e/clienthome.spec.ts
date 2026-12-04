import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, readFileSync } from 'node:fs';
import { blockTelegramScript, enterClientMode } from './helpers';

const BASE = '/lash-miniapp/';
const open = async (page: Page, q = '') => { await blockTelegramScript(page); await page.goto(`${BASE}?mock=1${q}`); };
const shot = async (page: Page, name: string) => { mkdirSync('e2e-artifacts', { recursive: true }); await page.screenshot({ path: `e2e-artifacts/${name}.png`, fullPage: false }); };
const opened = (page: Page) => page.evaluate(() => (window as unknown as { __opened?: string[] }).__opened ?? []);
const calls = (page: Page) => page.evaluate(() => (window as unknown as { __mockCalls: { route: string; asClient: boolean }[] }).__mockCalls);
const main = (page: Page) => page.evaluate(() => (window as unknown as { __main: { isVisible: boolean } }).__main.isVisible);
const primaries = (page: Page) => page.locator('#app .page .btn:not(.secondary):visible').count();

test('new client home: studio, chips, ONE primary "Book", three popular services, voucher row; no loyalty card', async ({ page }) => {
  await open(page);
  await expect(page.getByRole('heading', { name: 'Lash Studio' })).toBeVisible();
  await expect(page.getByText('Praha 4, Nusle')).toBeVisible();
  await expect(page.getByTestId('hours')).toHaveText(/Today 10:00–18:00/);
  await expect(page.getByRole('button', { name: 'Book', exact: true })).toBeVisible();
  expect(await primaries(page)).toBe(1);
  await expect(page.getByText('Popular services')).toBeVisible();
  await expect(page.getByRole('button', { name: /Gift voucher/ })).toBeVisible();
  await expect(page.getByTestId('loyalty')).toHaveCount(0);
  await expect(page.getByTestId('next-card')).toHaveCount(0);
});

test('portfolio, reviews and instagram chips open with openLink; unset ones (and a placeholder name) are not shown', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Portfolio' }).click();
  await page.getByRole('button', { name: 'Reviews' }).click();
  expect(await opened(page)).toEqual(['https://portfolio.example.test/work', 'https://reviews.example.test/studio']);
  await open(page, '&bare=1');
  await expect(page.getByRole('heading', { name: 'Book an appointment' })).toBeVisible();
  await expect(page.locator('.studio-chips')).toHaveCount(0);
});

test('no public services: one friendly line and "Ask the master", never a blank page', async ({ page }) => {
  await open(page, '&nosvc=1');
  await expect(page.getByTestId('no-services')).toContainText('Ask the master');
  expect(await primaries(page)).toBe(1);
});

test('gift row: using one leads into booking; buying shows test bank details, the QR, the variable symbol, then tells the master', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: /Gift voucher/ }).click();
  await page.getByRole('button', { name: 'I want to buy one' }).click();
  await page.getByRole('button', { name: '500 Kč', exact: true }).click();
  await page.getByRole('button', { name: 'Show payment details' }).click();
  const pay = page.getByTestId('pay');
  await expect(pay.getByRole('alert')).toContainText('Do not send money');
  await expect(pay.locator('img.pay-qr')).toBeVisible();
  await expect(pay.getByTestId('vs')).toHaveText('1000000001');
  await expect(pay).toContainText('CZ0000000000000000000000');
  await shot(page, 'voucher-buy');
  await pay.getByRole('button', { name: 'I have sent the payment' }).click();
  await expect(page.getByRole('status')).toContainText('Passed to the master');
  const sent = (await calls(page)) as unknown as { route: string; data: { amount?: number } }[];
  expect(sent.find((c) => c.route === 'vouchers/interest')!.data.amount).toBe(500);
});

test('returning client: greeting, next visit with actions, repeat, loyalty bar, primary "Book again"', async ({ page }) => {
  await open(page, '&returning=1&next=1&loyalty=card');
  await expect(page.getByRole('heading', { name: 'Hello, Anna' })).toBeVisible();
  const card = page.getByTestId('next-card');
  await expect(card).toContainText('Lash fill');
  await expect(card).toContainText('The address arrives before your visit');
  await expect(card.getByRole('button', { name: 'Directions' })).toHaveCount(0);
  await expect(card.getByRole('button', { name: 'Reschedule' })).toBeVisible();
  await expect(page.getByTestId('loyalty')).toContainText('Visits left until −10%: 4');
  await expect(page.getByRole('button', { name: /Repeat: Lash fill/ })).toBeVisible();
  expect(await primaries(page)).toBe(1);
  await card.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByTestId('next-card')).toHaveCount(0);
});

test('"Directions" appears only once the address is released, and sends it to the chat', async ({ page }) => {
  await open(page, '&next=1&adr=1');
  await page.getByRole('button', { name: 'Directions' }).click();
  await expect(page.getByText('The address is in your chat with the bot')).toBeVisible();
});

test('loyalty is shown only after a completed visit', async ({ page }) => {
  await open(page, '&next=1');
  await expect(page.getByTestId('next-card')).toBeVisible();
  await expect(page.getByTestId('loyalty')).toHaveCount(0);
});

test('tab bar: three tabs switch; hidden through the booking flow where Telegram\'s button is used; never both', async ({ page }) => {
  await open(page, '&nativeMain=1');
  const bar = page.getByTestId('cbar');
  await expect(bar.getByRole('tab')).toHaveCount(3);
  expect(await main(page)).toBe(false);
  await bar.getByRole('tab', { name: 'Bookings' }).click();
  await expect(page.getByTestId('no-upcoming')).toBeVisible();
  const ico = (await page.locator('.soft-empty > .icon').boundingBox())!;
  expect(Math.abs(ico.x + ico.width / 2 - page.viewportSize()!.width / 2), 'the empty-state icon is centred').toBeLessThanOrEqual(1);
  await expect(page.getByTestId('no-past')).toBeVisible();
  await bar.getByRole('tab', { name: 'Profile' }).click();
  await expect(page.getByRole('heading', { name: 'Anna Nováková' })).toBeVisible();
  expect(await main(page)).toBe(false);
  await bar.getByRole('tab', { name: 'Home' }).click();
  await page.getByRole('button', { name: 'Book', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Services and prices' })).toBeVisible();
  await expect(bar).toHaveCount(0);
  await page.getByRole('button', { name: /Lash fill/ }).click();
  await page.getByRole('button', { name: '10:30', exact: true }).click();
  await expect(bar).toHaveCount(0);
  await expect.poll(() => main(page)).toBe(true);
});

test('tab bar: floating above the safe area, compacts on scroll down and returns on the way up', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 480 });
  await open(page, '&safe=0,34&returning=1&next=1');
  const bar = page.getByTestId('cbar');
  const box = (await bar.boundingBox())!;
  expect(Math.round(480 - (box.y + box.height))).toBeGreaterThanOrEqual(34 + 8);
  expect(Math.round(box.x)).toBe(12);
  await page.mouse.wheel(0, 400);
  await expect(bar).toHaveClass(/compact/);
  for (const t of await bar.getByRole('tab').all()) expect((await t.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await page.mouse.wheel(0, -400);
  await expect(bar).not.toHaveClass(/compact/);
  await page.mouse.wheel(0, 2000);
  await page.waitForTimeout(300);
  const last = (await page.locator('#app .page > .section').last().boundingBox())!;
  expect(last.y + last.height).toBeLessThanOrEqual((await bar.boundingBox())!.y + 1);             // nothing hides under the floating bar
});

test('tab bar: reduced transparency or reduced motion gives a solid, still bar', async ({ page }) => {
  const style = () => page.getByTestId('cbar').evaluate((e) => ({ blur: getComputedStyle(e).backdropFilter, move: getComputedStyle(e.querySelector('.cbar-lens')!).transitionDuration }));
  await open(page);
  expect((await style()).blur).toContain('blur');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }] });
  expect(await style()).toEqual({ blur: 'none', move: '0s' });
  await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  expect(await style()).toEqual({ blur: 'none', move: '0s' });
});

for (const [lang, theme] of [['cs', 'light'], ['ru', 'dark'], ['uk', 'light'], ['en', 'dark']] as const) {
  test(`320 px, ${lang} / ${theme}: the three tabs and both homes fit; tab labels are not cut`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    for (const [name, q] of [['new', ''], ['returning', '&returning=1&next=1&adr=1&loyalty=card']] as const) {
      await open(page, `&lang=${lang}&theme=${theme}${q}`);
      for (let i = 0; i < 3; i++) {
        await page.getByTestId('cbar').getByRole('tab').nth(i).click();
        await page.waitForTimeout(400);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
        expect(await page.evaluate(() => [...document.querySelectorAll('.cbar-lb, .act span')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent))).toEqual([]);
        for (const s of await page.locator('.cbar-lb').allTextContents()) expect([...s].length).toBeLessThanOrEqual(11);
        await shot(page, `client-${name}-${i}-${lang}-${theme}`);
      }
    }
  });
}

test('profile: phone, language, offers switch, notifications, privacy, my data, delete chat; every row has its own icon', async ({ page }) => {
  await open(page);
  await page.getByRole('tab', { name: 'Profile' }).click();
  await expect(page.getByText('+420 000 000 000').first()).toBeVisible();
  const icons = await page.locator('#app .page > .section .cell .c-icon path').evaluateAll((p) => p.map((x) => x.getAttribute('d')));
  expect(new Set(icons).size).toBe(icons.length);
  await page.getByRole('switch', { name: 'Offers and news' }).click();
  await page.getByRole('button', { name: 'My data', exact: true }).click();
  await expect(page.getByText('Messages with V')).toBeVisible();
  await expect(page.getByText(/ask the master/i)).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Delete my chat with V' }).click();
  await expect(page.getByText('Chat history deleted')).toBeVisible();
  const routes = (await calls(page)).map((c) => c.route);
  expect(routes).toEqual(expect.arrayContaining(['marketing', 'mydata', 'chat/forget']));
});

test('client mode (owner): from System settings, banner, every call is flagged, remembered after reload, exit returns to the staff app', async ({ page }) => {
  await open(page, '&role=owner');
  await expect(page.getByRole('switch', { name: 'Client mode' })).toHaveCount(0);        // no switch on top of the staff screens
  await enterClientMode(page);
  await expect(page.getByTestId('cm-banner')).toContainText('You are viewing as a client');
  await expect(page.getByTestId('cbar')).toBeVisible();
  await expect(page.getByTestId('adm-bar')).toHaveCount(0);
  const flagged = (await calls(page)).filter((c) => c.route === 'bootstrap').at(-1)!;
  expect(flagged.asClient).toBe(true);
  // coming FROM the staff app its stylesheet is loaded too: no class of the client home may collide with it
  const chip = await page.getByTestId('hours').evaluate((e) => ({ dir: getComputedStyle(e).flexDirection, h: e.getBoundingClientRect().height, margin: getComputedStyle(e).marginLeft }));
  expect([chip.dir, chip.margin]).toEqual(['row', '0px']);
  expect(chip.h).toBeLessThanOrEqual(45);
  await page.reload();
  await expect(page.getByTestId('cm-banner')).toBeVisible();
  expect((await calls(page)).every((c) => c.asClient && !c.route.startsWith('admin/'))).toBe(true);
  await page.getByRole('button', { name: 'Exit' }).click();
  await expect(page.getByTestId('adm-bar').or(page.locator('.adm-tabs'))).toBeVisible();
  await expect(page.getByTestId('cm-banner')).toHaveCount(0);
});

test('a real client never sees the banner or a way into the staff app', async ({ page }) => {
  await open(page);
  await expect(page.getByTestId('cm-banner')).toHaveCount(0);
  await expect(page.getByRole('switch', { name: 'Client mode' })).toHaveCount(0);
});

test('System settings, "View as": Client sits next to Administrator and Master and opens client mode', async ({ page }) => {
  await open(page, '&role=owner');
  await page.getByRole('tab').last().click();
  await page.getByRole('button', { name: /^System/ }).click();
  await page.getByRole('button', { name: /^Client/ }).click();
  await expect(page.getByTestId('cm-banner')).toBeVisible();
});

for (const lang of ['ru', 'cs', 'uk', 'en'] as const) {
  test(`coming from the staff app (${lang}): every studio chip keeps icon and text on ONE line, under the name and area`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 700 });
    await open(page, `&role=owner&lang=${lang}`);
    await enterClientMode(page);
    await expect(page.getByTestId('hours')).toBeVisible();
    const chips = await page.locator('.studio-chips > *').evaluateAll((els) => els.map((e) => {
      const icon = e.querySelector('svg')!.getBoundingClientRect(), box = e.getBoundingClientRect();
      const range = document.createRange(); range.selectNode(e.lastChild!); const text = range.getBoundingClientRect();
      return { beside: icon.right <= text.left + 1 && Math.abs((icon.top + icon.bottom) / 2 - (text.top + text.bottom) / 2) <= 3, h: box.height };
    }));
    expect(chips.length).toBe(4);
    for (const c of chips) { expect(c.beside, 'icon beside its text').toBe(true); expect(c.h).toBeLessThanOrEqual(45); }
    await shot(page, `chips-from-staff-${lang}`);
  });
}

test('an administrator can set the Instagram and portfolio links in Settings, Studio', async ({ page }) => {
  await open(page, '&role=admin');
  await page.getByRole('tab').last().click();
  await page.getByRole('button', { name: /^Studio/ }).first().click();
  await expect(page.getByLabel('Instagram')).toBeVisible();
  await expect(page.getByLabel('Portfolio link', { exact: true })).toBeVisible();
});

test('delete my data: one button and a confirmation; afterwards a final screen and no further call', async ({ page }) => {
  await open(page);
  await page.getByRole('tab', { name: 'Profile' }).click();
  await expect(page.locator('#app .page > .section').getByRole('button', { name: 'Delete my data' })).toHaveCount(0);      // not on the list itself
  await page.getByRole('button', { name: 'My data', exact: true }).click();
  await page.getByRole('button', { name: 'Delete my data' }).click();
  await expect(page.getByRole('heading', { name: 'Your data is deleted' })).toBeVisible();
  await expect(page.getByTestId('cbar')).toBeHidden();
  const routes = (await calls(page)).map((c) => c.route);
  expect(routes.at(-1)).toBe('mydata/erase');
});

test('delete my data: refused with an explanation while a booking can no longer be cancelled', async ({ page }) => {
  await open(page, '&late=1');
  await page.getByRole('tab', { name: 'Profile' }).click();
  await expect(page.locator('#app .page > .section').getByRole('button', { name: 'Delete my data' })).toHaveCount(0);      // not on the list itself
  await page.getByRole('button', { name: 'My data', exact: true }).click();
  await page.getByRole('button', { name: 'Delete my data' }).click();
  await expect(page.getByRole('status')).toContainText('write to the master first');
});

test('staff bar: a rounded capsule with a lens, a real gear icon, five labels fit at 320 px in Russian; a sheet opens at its top every time', async ({ page }) => {
  await blockTelegramScript(page);
  await page.addInitScript(() => localStorage.setItem('adm.nav', 'bottom'));
  await page.setViewportSize({ width: 320, height: 600 });
  await page.goto(`${BASE}?mock=1&role=owner&staff=2&lang=ru`);
  const bar = page.getByTestId('adm-bar');
  expect(await bar.evaluate((e) => parseFloat(getComputedStyle(e).borderRadius))).toBeGreaterThan(30);
  expect((await bar.getByRole('tab').last().locator('path').getAttribute('d'))!.length).toBeGreaterThan(100);
  // the gear's outline and its hole share one centre (12,12 of the 24 box)
  const off = await bar.getByRole('tab').last().locator('path').evaluate((p) => {
    const parts = p.getAttribute('d')!.split('Z').filter(Boolean).map((d) => { const el = document.createElementNS('http://www.w3.org/2000/svg', 'path'); el.setAttribute('d', d + 'Z'); p.parentElement!.appendChild(el); const b = el.getBBox(); el.remove(); return [Math.abs(b.x + b.width / 2 - 12), Math.abs(b.y + b.height / 2 - 12)]; });
    return Math.max(...parts.flat());
  });
  expect(off).toBeLessThan(0.05);
  await bar.getByRole('tab').nth(3).click();
  expect(await page.evaluate(() => [...document.querySelectorAll('.ab-lb')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent))).toEqual([]);
  await shot(page, 'staff-bar-ru');
  const add = page.getByRole('button', { name: 'Новая услуга' });
  await add.click();
  await page.locator('.sheet.open').evaluate((e) => { e.scrollTop = e.scrollHeight; });
  await page.keyboard.press('Escape');
  await page.locator('.sheet-back').first().evaluate((e) => (e as HTMLElement).click());
  await add.click();
  await expect.poll(() => page.locator('.sheet.open').evaluate((e) => e.scrollTop)).toBe(0);
});

test('logo: the owner uploads a wide picture, sees it as clients will, and the client home shows it beside the name', async ({ page }) => {
  await blockTelegramScript(page);
  await page.addInitScript(() => localStorage.setItem('adm.nav', 'bottom'));
  await page.goto(`${BASE}?mock=1&role=owner&staff=2`);
  await page.getByRole('tab', { name: 'Settings' }).click();
  await page.getByRole('button', { name: /^Studio/ }).first().click();
  await expect(page.getByTestId('logo-preview')).toContainText('Dark mode');
  const png = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 900; c.height = 300; const g = c.getContext('2d')!; g.fillStyle = '#d4547a'; g.fillRect(0, 0, 900, 300); g.fillStyle = '#fff'; g.font = 'bold 150px sans-serif'; g.fillText('DEMO', 200, 205); return c.toDataURL('image/png').split(',')[1]!; });
  await page.locator('input[type=file]').setInputFiles({ name: 'demo.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  const pre = page.getByTestId('logo-light').locator('img');
  await expect(pre).toBeVisible();
  const sent = await page.evaluate(() => ((window as unknown as { __mockCalls: { route: string; data: { image_b64?: string } }[] }).__mockCalls.find((c) => c.route === 'admin/logo/save')!.data.image_b64!.length * 3) / 4);
  expect(sent).toBeLessThanOrEqual(36100);
  await shot(page, 'logo-studio');
  await enterClientMode(page);
  const img = page.locator('.home-logo img');
  await expect(img).toBeVisible();
  const b = (await img.boundingBox())!, h = (await page.locator('.studio-top h1').boundingBox())!;
  expect(b.width).toBeGreaterThan(b.height * 1.6);                                            // a wordmark keeps its shape instead of shrinking into a square
  expect(h.x).toBeGreaterThan(b.x + b.width);                           // beside the name
  await shot(page, 'logo-client');
});

for (const [device, w, h] of [['tablet', 820, 1180], ['computer', 1440, 900]] as const) {
  test(`${device}: the client app is a centred column with its bar and sheets; no sideways scroll`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await open(page, '&returning=1&next=1&adr=1&loyalty=card&logo=1');
    const centred = async (sel: string, max: number) => { const b = (await page.locator(sel).first().boundingBox())!; expect(b.width, sel).toBeLessThanOrEqual(max); expect(Math.abs(b.x - (w - b.x - b.width)), `${sel} centred`).toBeLessThanOrEqual(16); };
    await expect(page.getByTestId('next-card')).toBeVisible();
    await centred('#app .page', 620); await centred('.cbar', 462);
    await shot(page, `${device}-client-home`);
    await page.getByRole('tab', { name: 'Profile' }).click();
    await page.getByRole('button', { name: /Language/ }).click();
    await page.waitForTimeout(400);
    await centred('.sheet.open', 602);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });
  test(`${device}: the staff calendar uses the width, forms stay readable, the bar is centred`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await blockTelegramScript(page);
    await page.addInitScript(() => localStorage.setItem('adm.nav', 'bottom'));
    await page.goto(`${BASE}?mock=1&role=owner&staff=2`);
    await expect(page.getByTestId('cal')).toBeVisible();
    expect((await page.getByTestId('cal').boundingBox())!.width).toBeGreaterThan(Math.min(w - 40, 700));
    const bar = (await page.getByTestId('adm-bar').boundingBox())!;
    expect(bar.width).toBeLessThanOrEqual(522);
    expect(Math.abs(bar.x - (w - bar.x - bar.width))).toBeLessThanOrEqual(16);
    await shot(page, `${device}-staff-calendar`);
    await page.getByRole('tab', { name: 'Settings' }).click();
    expect((await page.locator('#app .page').boundingBox())!.width).toBeLessThanOrEqual(620);
    await shot(page, `${device}-staff-settings`);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });
}

for (const theme of ['light', 'dark'] as const) {
  test(`logo as SVG text (${theme}): pasted for both themes, previewed, and the client sees the matching drawing`, async ({ page }) => {
    await blockTelegramScript(page);
    await page.addInitScript(() => localStorage.setItem('adm.nav', 'bottom'));
    await page.goto(`${BASE}?mock=1&role=owner&staff=2&theme=${theme}`);
    await page.getByRole('tab', { name: 'Settings' }).click();
    await page.getByRole('button', { name: /^Studio/ }).first().click();
    const va = (mode: string) => readFileSync(`e2e/fixtures/va-logo-${mode}.svg`, 'utf8').trim().replace('><path', `><title>for-${mode}</title><path`);
    await page.getByLabel('Logo as SVG text (light mode)').fill(va('light'));
    await page.getByLabel('SVG for dark mode (optional)').fill(va('dark'));
    await expect(page.getByTestId('logo-dark').locator('img')).toHaveAttribute('src', /for-dark/);
    await page.getByRole('button', { name: 'Save SVG logo' }).click();
    await expect(page.getByRole('status')).toContainText('Logo saved');
    await enterClientMode(page);
    const visible = page.locator('.home-logo img:visible');
    await expect(visible).toHaveCount(1);
    await expect(visible).toHaveAttribute('src', new RegExp(`for-${theme}`));
    const box = (await visible.boundingBox())!, name = (await page.locator('.studio-top h1').boundingBox())!;
    expect([Math.round(box.width), Math.round(box.height)]).toEqual([56, 40]);
    expect(Math.round(name.x - (box.x + box.width))).toBe(14);                                   // breathing room beside the name
    expect(Math.abs(box.y + box.height / 2 - (name.y + name.height / 2))).toBeLessThanOrEqual(2);
    expect(await visible.evaluate((e) => { const c = getComputedStyle(e); return [c.borderStyle, c.paddingTop, c.backgroundColor, c.boxShadow]; })).toEqual(['none', '0px', 'rgba(0, 0, 0, 0)', 'none']);
    await shot(page, `logo-svg-${theme}`);
  });
}

test('logo as SVG text: something that does not draw is refused before it is sent', async ({ page }) => {
  await blockTelegramScript(page);
  await page.goto(`${BASE}?mock=1&role=owner&staff=2`);
  await page.getByRole('tab').last().click();
  await page.getByRole('button', { name: /^Studio/ }).first().click();
  await page.getByLabel('Logo as SVG text (light mode)').fill('<svg><oops');
  await page.getByRole('button', { name: 'Save SVG logo' }).click();
  await expect(page.getByRole('status')).toContainText('not a usable SVG');
});

test('a returning client sees the logo too, beside the greeting', async ({ page }) => {
  await open(page, '&returning=1&next=1&logo=1');
  const img = page.locator('.home-logo img:visible');
  await expect(img).toHaveCount(1);
  const a = (await img.boundingBox())!, h = (await page.getByRole('heading', { name: 'Hello, Anna' }).boundingBox())!;
  expect(Math.round(h.x - (a.x + a.width))).toBe(14);
});

for (const role of ['owner', 'admin', 'master'] as const) {
  test(`${role}: no client-mode switch or row on the staff screens or Settings home`, async ({ page }) => {
    await open(page, `&role=${role}`);
    await expect(page.getByRole('switch', { name: 'Client mode' })).toHaveCount(0);
    await page.getByRole('tab').last().click();
    await expect(page.getByRole('button', { name: /^Client/ })).toHaveCount(0);
  });
}

const toSummary = async (page: Page) => {
  await page.getByRole('button', { name: /Lash fill/ }).first().click();
  await page.getByRole('button', { name: '10:30', exact: true }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'Summary' })).toBeVisible();
};

test('checkout: a voucher code is checked on "Apply", shows what is paid and what is left, and goes with the booking', async ({ page }) => {
  await open(page);
  await toSummary(page);
  const field = page.getByLabel('Voucher code');
  await field.fill('WRON-GCOD-EAAA-AAAA');
  expect((await calls(page)).filter((c) => c.route === 'vouchers/check').length).toBe(0);         // typing alone never calls
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(page.getByRole('alert')).toContainText('cannot be used');
  await field.fill('LATE-AAAA-AAAA-AAAA');
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(page.getByRole('alert')).toContainText('Pick an earlier day');
  await field.fill('GOOD-AAAA-AAAA-AAAA');
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(page.getByTestId('to-pay')).toHaveText(/600\sKč/);
  await expect(page.getByText(/−400\sKč/)).toBeVisible();
  await shot(page, 'voucher-checkout');
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(page.getByText(/Voucher: 400\sKč paid/)).toBeVisible();
  const made = (await calls(page)) as unknown as { route: string; data: { voucher?: string } }[];
  expect(made.find((c) => c.route === 'appointments/create')!.data.voucher).toBe('GOOD-AAAA-AAAA-AAAA');
});

test('checkout: the approved loyalty discount is applied by itself with a notice; a gift-link voucher is one tap', async ({ page }) => {
  await open(page, '&loyalty=ready&gift=1');
  await toSummary(page);
  await expect(page.getByText('Your 10% loyalty discount (after 7 visits) is applied automatically.')).toBeVisible();
  await page.getByRole('button', { name: 'Use my voucher …WXYZ' }).click();
  await expect(page.getByTestId('to-pay')).toHaveText(/500\sKč/);                                   // 1000 - 10% = 900, voucher 400
  await shot(page, 'voucher-loyalty');
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(page.getByText('applied automatically')).toBeVisible();
});

test('fixes: the reply deadline reads like a date; review links are counted; the SVG save button stays inside its card', async ({ page }) => {
  await open(page);
  await toSummary(page);
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(page.getByTestId('done-title')).toBeVisible();
  expect(await page.locator('#app .page').innerText()).not.toMatch(/\d{4}-\d\d-\d\d/);
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto(`${BASE}?mock=1&role=owner&staff=2`);
  await page.getByRole('tab').last().click();
  await page.getByRole('button', { name: /^Studio/ }).first().click();
  const btn = (await page.getByRole('button', { name: 'Save SVG logo' }).boundingBox())!;
  const card = (await page.locator('.section .sec-body', { has: page.getByTestId('logo-preview') }).boundingBox())!;
  expect(btn.x).toBeGreaterThanOrEqual(card.x); expect(btn.x + btn.width).toBeLessThanOrEqual(card.x + card.width + 0.5);
});

test('buying a present: recipient, wishes and delivery are required to be sensible and go with the payment note; details can be kept in the chat', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: /Gift voucher/ }).click();
  await page.getByRole('button', { name: 'I want to buy one' }).click();
  await page.getByRole('button', { name: '1 000 Kč', exact: true }).click();
  await page.getByRole('switch', { name: 'It is a present' }).click();
  const show = page.getByRole('button', { name: 'Show payment details' });
  await expect(show).toBeDisabled();
  await page.getByLabel('Recipient: @username or Telegram ID').fill('@friend_one');
  await page.getByLabel('Wishes or description').fill('Happy birthday!');
  await page.getByRole('tab', { name: 'Electronic' }).click();
  await shot(page, 'voucher-present');
  await show.click();
  await page.getByRole('button', { name: 'Send details to my chat' }).click();
  await expect(page.getByRole('status')).toContainText('in your chat');
  await page.getByRole('button', { name: 'I have sent the payment' }).click();
  const sent = (await calls(page)) as unknown as { route: string; data: { amount?: number; gift?: unknown } }[];
  expect(sent.find((c) => c.route === 'vouchers/pay-send')!.data.amount).toBe(1000);
  expect(sent.find((c) => c.route === 'vouchers/interest')!.data.gift).toEqual({ to: '@friend_one', wishes: 'Happy birthday!', delivery: 'electronic' });
});

test('checkout: cash is the default; a bank deposit shows its amount, books, then the QR and "sent"', async ({ page }) => {
  await open(page, '&pay=optional');
  await toSummary(page);
  await expect(page.getByRole('button', { name: /Cash at the visit/ })).toContainText('✓');
  await expect(page.getByTestId('pay-now')).toHaveCount(0);
  await page.getByRole('button', { name: 'Bank transfer (QR)' }).click();
  await expect(page.getByTestId('pay-now')).toHaveText(/300\sKč/);
  await page.getByRole('tab', { name: 'Full price' }).click();
  await expect(page.getByTestId('pay-now')).toHaveText(/1\s000\sKč/);
  await page.getByRole('tab', { name: 'Deposit 30%' }).click();
  await shot(page, 'pay-choice');
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(page.getByTestId('pay-line')).toContainText('Not paid yet');
  await page.getByRole('button', { name: 'Pay', exact: true }).click();
  await expect(page.getByTestId('vs')).toHaveText('1000000001');
  await page.waitForTimeout(400);
  await shot(page, 'pay-bank');
  await page.getByRole('button', { name: 'I have sent the payment' }).click();
  await expect(page.getByTestId('pay-line')).toContainText('waiting for the studio');
  const made = (await calls(page)) as unknown as { route: string; data: { pay?: unknown } }[];
  expect(made.find((c) => c.route === 'appointments/create')!.data.pay).toEqual({ method: 'bank', kind: 'deposit' });
});

test('checkout: required prepayment offers no cash; without a bank account, buying a voucher is a plain request', async ({ page }) => {
  await open(page, '&pay=required');
  await toSummary(page);
  await expect(page.getByRole('button', { name: /Cash at the visit/ })).toHaveCount(0);
  await expect(page.getByText('This booking needs a prepayment.')).toBeVisible();
  await open(page, '&nobank=1');
  await page.getByRole('button', { name: /Gift voucher/ }).click();
  await page.getByRole('button', { name: 'I want to buy one' }).click();
  await expect(page.getByText('Passed to the master')).toBeVisible();
});

test('payments for admins: money to return is listed first and marked after a confirmation; the mode is a switch', async ({ page }) => {
  await blockTelegramScript(page);
  await page.setViewportSize({ width: 360, height: 760 });
  await page.goto(`${BASE}?mock=1&role=owner&staff=2`);
  await page.getByRole('tab').last().click();
  await page.getByRole('button', { name: /^Payments/ }).click();
  await expect(page.getByText('Money to return')).toBeVisible();
  await expect(page.getByTestId('bank-check')).toContainText('Not connected');
  await expect(page.getByRole('switch', { name: 'Only staff see payments' })).toBeChecked();
  await shot(page, 'pay-admin');
  await page.getByTestId('payment-1').getByRole('button', { name: 'Returned' }).click();
  await expect(page.getByText('Money to return')).toHaveCount(0);
  await page.getByRole('tab', { name: 'Required' }).click();
  await expect(page.getByTestId('pay-off-warn')).toHaveCount(0);
  await page.getByRole('tab', { name: 'Off', exact: true }).click();
  await expect(page.getByTestId('pay-off-warn')).toContainText('no payment is offered');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test('payments: "Try a booking" opens the booking screens without client view and leaves again', async ({ page }) => {
  await blockTelegramScript(page);
  await page.goto(`${BASE}?mock=1&role=owner&staff=2`);
  await page.getByRole('tab').last().click();
  await page.getByRole('button', { name: /^Payments/ }).click();
  await page.getByRole('button', { name: 'Try a booking' }).click();
  await expect(page.getByTestId('try-banner')).toBeVisible();
  const made = await calls(page);
  expect(made.filter((c) => c.route === 'bootstrap').at(-1)!.asClient).toBe(false);
  await page.getByTestId('try-banner').getByRole('button').click();
  await expect(page.getByTestId('try-banner')).toHaveCount(0);
  await expect(page.getByRole('tab').last()).toBeVisible();
});
