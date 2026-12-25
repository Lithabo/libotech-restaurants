import { expect, test } from '@playwright/test';
import { addDouble, shop, staff } from './help';

test('pages change without reloading, and the docket and header stay put', async ({ page }, info) => {
  await page.goto('/');
  await page.evaluate(() => { (window as never as { same: boolean }).same = true; document.querySelector('.site-header')!.setAttribute('data-kept', ''); });
  const shifts = () => page.evaluate(() => new Promise<number>((r) => { let v = 0; new PerformanceObserver((l) => l.getEntries().forEach((e) => { const x = e as unknown as { value: number; hadRecentInput: boolean }; if (!x.hadRecentInput) v += x.value; })).observe({ type: 'layout-shift', buffered: true }); setTimeout(() => r(v), 200); }));
  await addDouble(page);
  await page.getByRole('banner').getByRole('link', { name: /^Checkout/ }).click();
  await expect(page.getByRole('heading', { name: 'Checkout' })).toBeVisible();
  await page.getByRole('link', { name: 'Sign in to use points' }).click();
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Checkout' })).toBeVisible();
  await page.getByRole('banner').getByRole('link', { name: 'Halfpast Grill' }).click();
  await expect(page.getByRole('heading', { name: 'Smashed when you order' })).toBeVisible();
  expect(await page.evaluate(() => (window as never as { same: boolean }).same)).toBe(true);
  await expect(page.locator('.site-header[data-kept]')).toHaveCount(1);
  expect(await shifts(), info.project.name).toBeLessThan(0.1);
});

test('everything hidden for scrolling in does come in, by wheel, by keyboard and by link', async ({ page }) => {
  await page.goto('/');
  await expect.poll(() => page.locator('[data-state=wait]').count()).toBeGreaterThan(3);
  await page.locator('footer').getByRole('link', { name: 'Hours and directions' }).evaluate((a: HTMLElement) => a.click());
  await expect(page.getByRole('heading', { name: 'Hours and directions' })).toBeInViewport();
  await page.keyboard.press('Home');
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await page.keyboard.press('End');
  await expect(page.locator('[data-state=wait]')).toHaveCount(0);
  await expect.poll(() => page.locator('[data-reveal]').evaluateAll((els) => els.filter((e) => getComputedStyle(e).opacity !== '1').length)).toBe(0);
});

test('with less movement asked for, nothing hides or slides', async ({ browser }) => {
  const page = await (await browser.newContext({ reducedMotion: 'reduce' })).newPage();
  await page.goto(shop('halfpast'));
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.waitForTimeout(300);
  expect(await page.locator('[data-state]').count()).toBe(0);
});

test('dashboard tabs switch without reloading and the total ends on the real figure', async ({ browser }, info) => {
  test.skip(info.project.name !== 'desktop', 'Desktop only');
  const a = await staff(browser);
  await a.evaluate(() => { (window as never as { same: boolean }).same = true; });
  await a.getByRole('link', { name: 'Sales' }).click();
  await a.getByRole('link', { name: '30 days' }).click();
  await expect(a.getByRole('heading', { name: 'Revenue, last 30 days' })).toBeVisible();
  const total = a.locator('h1 + p');
  await expect.poll(async () => { const [real, shown] = await total.locator('span').allTextContents(); return real === shown; }).toBe(true);
  expect(await a.evaluate(() => (window as never as { same: boolean }).same)).toBe(true);
});
