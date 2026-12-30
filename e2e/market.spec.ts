import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { addDouble, details, shop, staff, toCheckout } from './help';

const home = shop('kitchens');
const shot = (p: Page, name: string, fullPage = false) => (process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/${name}-${p.viewportSize()!.width}.png`, fullPage }) : Promise.resolve());
const clean = async (p: Page) => { await p.waitForTimeout(900); expect((await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([]); };
const fits = async (p: Page) => expect(await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
const check = async (p: Page, name: string, full = true) => { await fits(p); await clean(p); await shot(p, name, full); };

test('someone finds food, pays online, and follows it to the door', async ({ page, browser }, info) => {
  test.setTimeout(120_000);
  await page.goto(home);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hungry? Every kitchen is here');
  await expect(page.getByRole('link', { name: /Halfpast Grill/ }).first()).toBeVisible();
  await expect(page.getByText('Mama Zodwa Kitchen')).toHaveCount(0);
  expect(await page.locator('main img').evaluateAll((x) => Promise.all(x.map(async (i) => (await fetch((i as HTMLImageElement).src)).status)))).not.toContain(404);
  await check(page, 'm-home');
  await page.getByRole('textbox', { name: 'Meal or kitchen' }).fill('smash');
  await page.getByRole('button', { name: 'Find food' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('“smash”');
  await expect(page.getByRole('link', { name: /Bafo Kota/ })).toHaveCount(0);
  await check(page, 'm-search');
  await page.getByRole('link', { name: /Double smash Halfpast Harbour/ }).click();
  const sheet = page.getByRole('dialog', { name: 'Double smash' });
  await expect(sheet).toBeVisible();
  await sheet.getByRole('button', { name: 'Close' }).click();
  await expect(sheet).toBeHidden();
  await addDouble(page);
  await expect(page.getByRole('link', { name: 'Basket, 2 meals' })).toBeVisible();
  await check(page, 'm-kitchen');

  // A second kitchen gets its own basket.
  await page.goto(`${home}/k/bafokota`);
  await page.getByRole('button', { name: 'Choose options for The Full House' }).click();
  await page.getByRole('dialog', { name: 'The Full House' }).getByRole('button', { name: /^Add for/ }).click();
  await page.goto(`${home}/basket`);
  await expect(page.getByText('You have meals from 2 kitchens')).toBeVisible();
  await check(page, 'm-basket');
  await page.goto(`${home}/k/halfpast-harbour`);
  await toCheckout(page);
  await expect(page.getByText('Your order from Halfpast Harbour')).toBeVisible();
  await page.getByLabel('Your area').selectOption({ index: 1 });
  await page.getByLabel('Street address').fill('7 Test Road');
  await details(page, `market-${info.project.name}@example.com`);
  await check(page, 'm-checkout');
  await page.getByRole('button', { name: /^Pay R/ }).click();
  await page.waitForURL(/kitchens\.localhost.*\/k\/halfpast-harbour\/pay\/demo/);
  await page.getByRole('button', { name: 'Pretend the card is declined' }).click();
  await expect(page.getByText('Nothing was charged')).toBeVisible();
  await page.getByRole('button', { name: /^Pay R/ }).click();
  await page.waitForURL(/\/k\/halfpast-harbour\/track\//);
  await expect(page.getByText('The kitchen has your order')).toBeVisible();
  await check(page, 'm-track');
  const receipt = await page.getByRole('link', { name: 'Get PDF receipt' }).getAttribute('href');
  expect(await page.evaluate(async (u) => (await fetch(u!)).headers.get('content-type'), receipt)).toBe('application/pdf');
  await expect(page.getByRole('link', { name: 'Basket, 1 meal' })).toBeVisible();

  // The kitchen moves it, and the customer's page follows by itself.
  const number = (await page.getByRole('heading', { level: 1 }).textContent())!.replace('No. ', '');
  const cook = await staff(browser, 'halfpast-harbour', 'kitchen');
  await cook.getByRole('button', { name: `Accept order, ${number}` }).click();
  await expect(page.getByText('Your food is being made')).toBeVisible({ timeout: 15_000 });
  await page.goto(`${home}/orders`);
  await expect(page.getByRole('link', { name: new RegExp(`Halfpast Harbour.*${number}`) })).toBeVisible();
  await check(page, 'm-orders');
});

test('an owner takes the kitchen off the shared site, and puts it back', async ({ page, browser }, info) => {
  test.skip(info.project.name !== 'desktop', 'Runs once');
  const o = await staff(browser, 'bafokota');
  const set = async (on: boolean) => { await o.goto(`${shop('bafokota')}/admin/settings`); await o.getByLabel('Show my kitchen on Takeaway Pro').setChecked(on); await o.getByRole('button', { name: 'Save details' }).click(); await expect(o.getByText('Details saved')).toBeVisible(); };
  await set(false);
  await page.goto(home);
  await expect(page.getByRole('link', { name: /Bafo Kota/ })).toHaveCount(0);
  expect((await page.goto(`${home}/k/bafokota`))!.status()).toBe(404);
  await set(true);
  expect((await page.goto(`${home}/k/bafokota`))!.status()).toBe(200);
});

test('areas, unknown words, privacy and the way back up', async ({ page }) => {
  await page.goto(`${home}/search?q=zzzz`);
  await expect(page.getByText('No kitchen has this right now')).toBeVisible();
  await fits(page);
  expect((await page.goto(`${home}/k/mamazodwa`))!.status()).toBe(404);
  for (const p of ['sitemap.xml', 'robots.txt', 'kitchens/share.jpg']) expect(await page.evaluate(async (u) => (await fetch(u)).status, `/${p}`)).toBe(200);
  await page.goto(`${home}/privacy`);
  await check(page, 'm-privacy');
  await page.goto(home);
  const up = page.getByRole('button', { name: 'Back to the top' });
  await expect(up).toBeHidden();
  await page.evaluate(() => window.scrollTo({ top: 99999, behavior: 'instant' }));
  const from = await page.evaluate(() => scrollY), box = (await up.boundingBox())!;
  await page.mouse.move(box.x + 20, box.y + 20);
  await page.mouse.down(); await page.waitForTimeout(900); await page.mouse.up();
  await page.waitForTimeout(150);
  const held = await page.evaluate(() => scrollY);
  expect(held).toBeLessThan(from); expect(held).toBeGreaterThan(0);
  await up.click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
});
