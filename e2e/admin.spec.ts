import { createHmac } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { quickOrder, shop, staff } from './help';

test.beforeEach(({}, info) => { test.skip(info.project.name !== 'desktop', 'Runs once'); });

test('adds a meal with a photo and choices, changes it, and sells it out', async ({ page, browser }) => {
  const a = await staff(browser);
  await a.getByRole('link', { name: 'Menu', exact: true }).click();
  await a.getByRole('link', { name: 'Add a meal' }).click();
  await a.getByLabel('Name', { exact: true }).fill('Vetkoek and mince');
  await a.getByLabel('Description').fill('Golden dough, curried mince.');
  await a.getByLabel('Price in rand').fill('forty');
  await a.getByLabel('Section').selectOption('Add a new section');
  await a.getByLabel('New section').fill('Specials');
  await a.getByLabel('Photo').setInputFiles('scripts/photos/fries.jpg');
  await a.getByRole('button', { name: 'Add a group' }).click();
  await a.getByLabel('Group name').fill('Size');
  await a.getByLabel('Must choose').fill('1');
  await a.getByLabel('Option name').fill('Large');
  await a.getByLabel('Extra price for Large').fill('12,50');
  await a.getByRole('button', { name: 'Save meal' }).click();
  await expect(a.getByText('Price must be a price like 45')).toBeVisible();
  await expect(a.getByLabel('Name', { exact: true })).toHaveValue('Vetkoek and mince');
  await a.getByLabel('Price in rand').fill('45');
  await a.getByRole('button', { name: 'Save meal' }).click();
  await expect(a.getByText('The meal is on your menu')).toBeVisible();

  await page.goto('/');
  await page.getByRole('button', { name: 'Choose options for Vetkoek and mince' }).click();
  await expect(page.getByRole('button', { name: 'Add for R57.50' })).toBeVisible();

  await a.getByLabel('Price in rand').fill('50');
  await a.getByRole('button', { name: 'Save meal' }).click();
  await expect(a.getByText('Meal saved')).toBeVisible();
  await a.getByRole('link', { name: 'Back to the menu' }).click();
  await a.getByRole('switch', { name: 'Vetkoek and mince in stock' }).click();
  await expect(a.getByRole('switch', { name: 'Vetkoek and mince in stock' })).toHaveText('Sold out');
  await page.reload();
  const card = page.getByRole('listitem').filter({ hasText: 'Vetkoek and mince' });
  await expect(card.getByText('Sold out')).toBeVisible();
  await expect(card.getByText('R50')).toBeVisible();
});

test('refuses a file that is not a photo', async ({ browser }) => {
  const a = await staff(browser);
  await a.goto(`${shop('halfpast')}/admin/menu/new`);
  await a.getByLabel('Name', { exact: true }).fill('Trick');
  await a.getByLabel('Price in rand').fill('10');
  await a.getByLabel('Photo').setInputFiles({ name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('<script>alert(1)</script>') });
  await a.getByRole('button', { name: 'Save meal' }).click();
  await expect(a.getByText('not a photo we can read')).toBeVisible();
});

test('declines a paid order and refunds it', async ({ page, browser }) => {
  await quickOrder(page, 'declined@example.com');
  const number = (await page.getByRole('heading', { level: 1 }).textContent())!.replace('No. ', '');
  const a = await staff(browser);
  await a.getByRole('button', { name: `Decline ${number}` }).click();
  await a.getByLabel(`Why decline ${number}?`).fill('Out of buns');
  await a.getByRole('button', { name: 'Decline and refund R274' }).click();
  await expect(page.getByText('Sorry, the kitchen could not make this order')).toBeVisible();
  await expect(page.getByText('Refunded', { exact: true })).toBeVisible();
});

test('pauses orders, creates a promo code, sets a holiday and shows sales', async ({ page, browser }) => {
  const a = await staff(browser);
  await a.getByRole('button', { name: 'Taking orders. Pause' }).click();
  await expect(a.getByRole('button', { name: 'Orders paused. Resume' })).toBeVisible();
  await page.goto('/');
  await expect(page.getByText('The kitchen has paused orders for now.').first()).toBeVisible();
  await a.getByRole('button', { name: 'Orders paused. Resume' }).click();
  await expect(a.getByRole('button', { name: 'Taking orders. Pause' })).toBeVisible();

  await a.getByRole('link', { name: 'Promotions' }).click();
  await a.getByLabel('Code').fill('lunch20');
  await a.getByLabel('Type').selectOption('Percent off');
  await a.getByLabel('How much').fill('20');
  await a.getByRole('button', { name: 'Create promo code' }).click();
  await expect(a.getByText('LUNCH20 is live')).toBeVisible();
  await a.getByRole('switch', { name: 'LUNCH20 active' }).click();
  await expect(a.getByRole('switch', { name: 'LUNCH20 active' })).toHaveText('Off');

  await a.getByRole('link', { name: 'Hours' }).click();
  await a.getByLabel('Date').fill('2030-12-25');
  await a.getByLabel('Name of the day').fill('Christmas');
  await a.getByRole('button', { name: 'Save special day' }).click();
  await expect(a.getByText('2030-12-25')).toBeVisible();

  await a.getByRole('link', { name: 'Sales' }).click();
  for (const r of ['Today', '30 days', '7 days']) { await a.getByRole('navigation', { name: 'Period' }).getByRole('link', { name: r, exact: true }).click(); await expect(a.getByRole('heading', { name: new RegExp(r === 'Today' ? 'by hour' : 'by day') })).toBeVisible(); }
  await expect(a.getByRole('heading', { name: /Best sellers/ })).toBeVisible();
  await a.getByRole('link', { name: 'Customers' }).click();
  await a.getByLabel('Find a customer').fill('leRAto');
  await a.getByRole('button', { name: 'Find' }).click();
  await expect(a.getByRole('row')).toHaveCount(2);
});

test('keeps kitchen staff out of money pages, and one shop\'s staff out of the other', async ({ browser }) => {
  const k = await staff(browser, 'halfpast', 'kitchen');
  await expect(k.getByRole('link', { name: 'Sales' })).toHaveCount(0);
  await k.goto(`${shop('halfpast')}/admin/sales`);
  await expect(k).toHaveURL(/\/admin$/);
  // Copy the sign-in cookie to the other restaurant's address.
  const c = (await k.context().cookies()).find((x) => x.name === 'staff')!;
  await k.context().addCookies([{ name: 'staff', value: c.value, url: shop('bafokota') }]);
  await k.goto(`${shop('bafokota')}/admin`);
  await expect(k).toHaveURL(/admin\/login/);
});

test('puts the owners on the website, and only on that kitchen\'s website', async ({ page, browser }) => {
  const a = await staff(browser), site = `${shop('halfpast')}/`;
  await page.goto(site);
  await expect(page.locator('#about')).toHaveCount(0);
  await a.getByRole('link', { name: 'Settings' }).click();
  await expect(page.getByRole('link', { name: 'WhatsApp' })).toHaveCount(0);
  await a.getByLabel('WhatsApp number').fill('082 555 0101');
  await a.getByLabel('Instagram name').fill('https://instagram.com/halfpast.test');
  await a.getByRole('button', { name: 'Save details' }).click();
  await expect(a.getByText('Details saved')).toBeVisible();
  await a.getByLabel('Your story').fill('We started with one pan.\nNow we feed the whole street.');
  await a.getByRole('button', { name: 'Save About us' }).click();
  await expect(a.getByText('About us saved')).toBeVisible();
  const owner = a.locator('form').filter({ has: a.getByRole('button', { name: 'Save photo' }) });
  await owner.getByLabel('Name or caption').fill('Zola Test');
  await owner.getByLabel('Role').fill('Founder');
  await owner.getByLabel('Photo').setInputFiles('scripts/photos/fries.jpg');
  await owner.getByRole('button', { name: 'Save photo' }).click();
  await expect(a.getByRole('button', { name: 'Remove Zola Test' })).toBeVisible();
  await page.goto(site);
  await page.getByRole('navigation').getByRole('link', { name: 'About us' }).first().click();
  await expect(page.locator('#visit').getByRole('link', { name: 'WhatsApp' })).toHaveAttribute('href', /wa\.me\/27825550101/);
  await expect(page.locator('#visit').getByRole('link', { name: 'Instagram' })).toHaveAttribute('href', 'https://www.instagram.com/halfpast.test/');
  const about = page.getByRole('region', { name: 'About us' });
  await expect(about.getByRole('heading', { name: 'Zola Test' })).toBeVisible();
  await expect(about.getByText('Now we feed the whole street.')).toBeVisible();
  await expect.poll(() => about.getByRole('img', { name: 'Zola Test' }).evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  await page.goto(`${shop('bafokota')}/`);
  await expect(page.locator('#about')).toHaveCount(0);
  await a.getByRole('button', { name: 'Remove Zola Test' }).click();
  await expect(a.getByRole('button', { name: 'Remove Zola Test' })).toHaveCount(0);
  await a.getByLabel('WhatsApp number').fill('');
  await a.getByLabel('Instagram name').fill('');
  await a.getByRole('button', { name: 'Save details' }).click();
  await expect(a.getByText('Details saved')).toBeVisible();
  await a.getByLabel('Your story').fill('');
  await a.getByRole('button', { name: 'Save About us' }).click();
  await expect(a.getByText('About us saved')).toBeVisible();
  await page.goto(site);
  await expect(page.locator('#about')).toHaveCount(0);
});

test('accepts only correctly signed Paystack messages', async ({ browser }) => {
  const a = await staff(browser, 'bafokota');
  await a.getByRole('link', { name: 'Payments' }).click();
  await expect(a.getByText('Paystack is not connected yet')).toBeVisible();
  await expect(a.getByRole('link', { name: 'Open Paystack sign-up' })).toHaveAttribute('href', /dashboard\.paystack\.com/);
  await a.getByLabel('Paystack secret key').fill(`pk_test_${'a1'.repeat(20)}`);
  await a.getByRole('button', { name: 'Connect Paystack' }).click();
  await expect(a.getByText('That is the public key')).toBeVisible();
  const key = `sk_test_${'a1'.repeat(20)}`;
  await a.getByLabel('Paystack secret key').fill(key);
  await a.getByRole('button', { name: 'Connect Paystack' }).click();
  await expect(a.getByText('Connected with a test key')).toBeVisible();
  expect(await a.content()).not.toContain(key);
  const send = (body: string, sig: string) => fetch('http://127.0.0.1:3100/api/webhooks/paystack/bafokota', { method: 'POST', body, headers: { 'x-paystack-signature': sig } }).then((r) => r.status);
  const body = JSON.stringify({ event: 'charge.success', data: { id: 1, reference: 'made-up', amount: 100, currency: 'ZAR' } });
  const good = createHmac('sha512', key).update(body).digest('hex');
  expect(await send(body, good)).toBe(200);
  expect(await send(body, 'bad')).toBe(401);
  expect(await send(body + ' ', good)).toBe(401);
  await expect(a.locator('code').filter({ hasText: '/api/webhooks/paystack/bafokota' })).toBeVisible();
  await a.getByText('Disconnect Paystack').first().click();
  await a.getByLabel('I am sure').check();
  await a.getByRole('button', { name: 'Disconnect Paystack' }).click();
  await expect(a.getByText('Paystack is not connected yet')).toBeVisible();
  expect(await send(body, good)).toBe(404);
});

test('the timed job needs its secret', async () => {
  const go = (h: Record<string, string>) => fetch('http://127.0.0.1:3100/api/cron', { headers: h }).then((r) => r.status);
  expect(await go({})).toBe(401);
  expect(await go({ authorization: 'Bearer test-cron' })).toBe(200);
});
