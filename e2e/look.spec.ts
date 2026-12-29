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

// Colours are measured on the finished page, so movement is switched off here. motion.spec.ts covers the movement.
test.use({ contextOptions: { reducedMotion: 'reduce' } });

test('customer pages are accessible and fit the screen in both themes', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(`${m.text()} ${m.location().url}`));
  page.on('pageerror', (e) => errors.push(String(e)));
  for (const s of ['halfpast', 'bafokota']) {
    await page.goto(shop(s));
    await check(page, s);
    await page.evaluate(async () => { document.querySelectorAll('img').forEach((i) => { i.loading = 'eager'; }); await Promise.all([...document.images].map((i) => i.decode().catch(() => {}))); });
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
  for (const path of ['', '/orders', '/menu', '/menu/new', '/sales', '/promotions', '/customers', '/hours', '/settings']) {
    await page.goto(`${shop('halfpast')}/admin${path}`);
    await check(page, `admin${path}`);
    await page.screenshot({ path: `screenshots/admin${path.replaceAll('/', '-') || '-today'}-${info.project.name}.png`, fullPage: path !== '/customers' });
  }
});

test('the header, the special and the phone menu lead into an order', async ({ browser, page }, info) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Get this special' }).click();
  const sheet = page.getByRole('dialog', { name: 'Wings for the table' });
  await sheet.getByLabel('Peri-peri').check();
  await sheet.getByRole('button', { name: 'Add for R265' }).click();
  await expect(sheet).toBeHidden();
  if (info.project.name !== 'desktop') {
    await page.getByRole('button', { name: 'Open the site menu' }).click();
    const menu = page.getByRole('dialog', { name: 'Site menu' });
    await check(page, 'site menu');
    await page.screenshot({ path: `screenshots/sitemenu-${info.project.name}.png` });
    // Every section of the food menu has its own way in.
    const tile = menu.locator('.food-tile').last(), section = (await tile.textContent())!;
    await tile.click();
    await expect(menu).toBeHidden();
    await expect(page.getByRole('heading', { name: section, exact: true, level: 3 })).toBeInViewport();
    await page.getByRole('button', { name: 'Open the site menu' }).click();
    await menu.getByRole('link', { name: 'Rewards' }).click();
    await expect(menu).toBeHidden();
    await expect(page.getByRole('heading', { name: 'Every order pays you back' })).toBeInViewport();
  }
  await page.getByRole('banner').getByRole('link', { name: 'Checkout, 1 meal, R265' }).click();
  await expect(page.getByRole('heading', { name: 'Checkout' })).toBeVisible();
  if (info.project.name !== 'desktop') return;
  // The owner can switch the special off and on again.
  const a = await staff(browser);
  await a.goto(`${shop('halfpast')}/admin/settings`);
  for (const [meal, seen] of [['No special right now', 0], ['Wings for the table', 1]] as const) {
    await a.locator('select[name=promoItemId]').selectOption({ label: meal });
    await a.getByRole('button', { name: 'Save details' }).click();
    await expect(a.getByText('Details saved')).toBeVisible();
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Get this special' })).toHaveCount(seen);
  }
});

test('the wide header keeps its logo, links and order block while the information row scrolls away', async ({ page, viewport }) => {
  test.skip(viewport!.width < 1024, 'wide screens only');
  await page.goto('/');
  const bar = page.getByRole('banner');
  await expect(page.locator('.info')).toBeInViewport();
  await page.mouse.wheel(0, 900);
  await expect(page.locator('.info')).not.toBeInViewport();
  await expect(bar.getByRole('link', { name: 'Halfpast Grill' })).toBeInViewport({ ratio: 1 });
  await expect(bar.getByRole('link', { name: 'Order now' })).toBeInViewport();
  await expect(bar.getByRole('link', { name: 'Rewards' })).toBeInViewport({ ratio: 1 });
});
