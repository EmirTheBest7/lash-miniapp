import type { Page } from '@playwright/test';
/** Presses Telegram's own back arrow (the mock's). False when no screen has bound it. */
export const nativeBack = (page: Page): Promise<boolean> => page.evaluate(() => (window as unknown as { __back: () => boolean }).__back());
/** The real telegram-web-app.js is not loaded in tests (no network, no Telegram): the dev mock stands in for window.Telegram. */
export async function blockTelegramScript(page: Page): Promise<void> {
  await page.route('https://telegram.org/**', (r) => r.abort());
  await page.addInitScript(() => { try { if (!localStorage.getItem('adm.nav')) localStorage.setItem('adm.nav', 'top'); if (!localStorage.getItem('adm.start')) localStorage.setItem('adm.start', 'cal'); } catch { /* none */ } });   // the classic top switcher unless a test picks the bottom bar
}
/** The owner's way into client mode: Settings > System > View as > Client. */
export async function enterClientMode(page: Page): Promise<void> {
  await page.getByRole('tab').last().click();
  await nativeBack(page);                                                            // a Settings sub-screen may still be open
  await page.locator('.section button.cell.has-icon').last().click();                  // System is the owner's last row
  await page.locator('button.cell', { has: page.locator('.c-title', { hasText: /^(Client|Klient|Клиент|Клієнт)$/ }) }).click();
}
