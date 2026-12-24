import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { addDouble, quickOrder, shop, staff } from './help';

async function check(page: Page, name: string) {
  await page.waitForTimeout(500);
  const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(axe.violations.map((v) => `${name}: ${v.id} ${v.nodes.slice(0, 3).map((n) => n.target + ' ' + (n.any[0]?.message ?? '')).join(' | ')}`)).toEqual([]);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(wide, `${name} scrolls sideways`).toBeLessThanOrEqual(0);
}

test('customer pages are accessible and fit the screen in both themes', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  for (const s of ['halfpast', 'bafokota']) {
    await page.goto(shop(s));
    await check(page, s);
    await page.screenshot({ path: `screenshots/${s}-${info.project.name}.png`, fullPage: true });
  }
  await page.goto('/');
  await page.getByRole('button', { name: 'Choose options for Double smash' }).click();
  await check(page, 'meal options');
  await page.screenshot({ path: `screenshots/meal-${info.project.name}.png` });
  await page.keyboard.press('Escape');
  await addDouble(page);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `screenshots/docket-${info.project.name}.png` });
  await page.goto('/checkout');
  await check(page, 'checkout');
  await page.screenshot({ path: `screenshots/checkout-${info.project.name}.png`, fullPage: true });
  await page.goto('/account');
  await check(page, 'account');
  await quickOrder(page, `look-${info.project.name}@example.com`);
  await check(page, 'tracking');
  await page.screenshot({ path: `screenshots/track-${info.project.name}.png`, fullPage: true });
  expect(errors).toEqual([]);
});

test('dashboard pages are accessible and fit the screen', async ({ browser, page: p }, info) => {
  const page = await staff(browser);
  await page.setViewportSize(p.viewportSize()!);
  for (const path of ['', '/menu', '/menu/new', '/sales', '/promotions', '/customers', '/hours', '/settings']) {
    await page.goto(`${shop('halfpast')}/admin${path}`);
    await check(page, `admin${path}`);
    await page.screenshot({ path: `screenshots/admin${path.replaceAll('/', '-') || '-orders'}-${info.project.name}.png`, fullPage: path !== '/customers' });
  }
});
