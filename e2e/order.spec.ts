import { expect, test } from '@playwright/test';
import { addDouble, details, quickOrder, shop, staff, toCheckout } from './help';

test('orders for delivery, survives a declined card, and watches the kitchen live', async ({ page, browser }) => {
  await page.goto('/');
  await addDouble(page);
  await toCheckout(page);
  await page.getByRole('button', { name: 'Delivery', exact: true }).click();
  await page.getByLabel('Your area').selectOption({ label: 'Town centre, R25' });
  await page.getByLabel('Street address').fill('4 Test Road');
  await details(page, `delivery-${Date.now()}@example.com`);
  await page.getByLabel('Voucher code').fill('nope');
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(page.getByText('That voucher code is not active')).toBeVisible();
  await page.getByLabel('Voucher code').fill('first50');
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(page.getByText('FIRST50 takes R50 off')).toBeVisible();
  await page.getByRole('button', { name: 'Pay R249' }).click();
  await page.getByRole('button', { name: 'Pretend the card is declined' }).click();
  await expect(page.getByText('The card was declined')).toBeVisible();
  await page.getByRole('button', { name: 'Pay R249' }).click();
  await expect(page.getByText('The kitchen has your order')).toBeVisible();
  const number = (await page.getByRole('heading', { level: 1 }).textContent())!.replace('No. ', '');

  const pdf = await page.evaluate(async (u) => { const r = await fetch(u); return [r.status, r.headers.get('content-type'), (await r.text()).slice(0, 5)]; }, (await page.getByRole('link', { name: 'Get PDF receipt' }).getAttribute('href'))!);
  expect(pdf).toEqual([200, 'application/pdf', '%PDF-']);

  const kitchen = await staff(browser, 'halfpast', 'kitchen');
  await kitchen.getByRole('button', { name: `Accept order, ${number}` }).click();
  // The customer's page must change without a reload.
  await expect(page.getByText('Your food is being made')).toBeVisible();
  await kitchen.getByRole('button', { name: `Mark ready, ${number}` }).click();
  await kitchen.getByRole('button', { name: `Send with driver, ${number}` }).click();
  await expect(page.getByText('Your driver is on the way')).toBeVisible();
  await kitchen.getByRole('button', { name: `Mark delivered, ${number}` }).click();
  await expect(page.getByText('Done. Enjoy it hot')).toBeVisible();
  await page.goto('/');
  await expect(page.getByRole('button', { name: /See your docket/ })).toBeHidden();
});

test('schedules a collection order and shows the time to the kitchen', async ({ page, browser }) => {
  await page.goto('/');
  await addDouble(page);
  await toCheckout(page);
  await page.getByRole('button', { name: 'Collection' }).click();
  await details(page, `later-${Date.now()}@example.com`);
  await page.getByLabel('Schedule for later').check();
  await page.getByLabel('Day').selectOption({ index: 1 });
  await page.getByRole('combobox', { name: 'Time' }).selectOption({ label: '12:30' });
  await page.getByRole('button', { name: /^Pay R/ }).click();
  await page.getByRole('button', { name: /^Pay R/ }).click();
  await expect(page.getByText(/Scheduled for .*12:30/)).toBeVisible();
  const number = (await page.getByRole('heading', { level: 1 }).textContent())!.replace('No. ', '');
  const kitchen = await staff(browser);
  await expect(kitchen.locator('article', { hasText: number }).getByText(/For .*12:30/)).toBeVisible();
});

test('changes quantities, keeps the docket after a reload and says what is wrong', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Add Loaded fries' }).click();
  await page.reload();
  await toCheckout(page);
  await page.getByRole('button', { name: 'One more Loaded fries' }).click();
  await expect(page.getByText('R144').filter({ visible: true }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Collection' }).click();
  await details(page, 'x@example.com');
  await page.getByLabel('Cell number').fill('12');
  await page.getByRole('button', { name: /^Pay R/ }).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText('Enter a cell number');
  await page.getByRole('button', { name: 'One less Loaded fries' }).click();
  await page.getByRole('button', { name: 'One less Loaded fries' }).click();
  await expect(page.getByRole('heading', { name: 'Your docket is empty' })).toBeVisible();
});

test('one restaurant cannot open another restaurant\'s order', async ({ page }) => {
  const url = await quickOrder(page, `private-${Date.now()}@example.com`);
  const path = new URL(url).pathname;
  await page.goto(shop('bafokota') + path);
  await expect(page.getByRole('heading', { name: 'We could not find that page' })).toBeVisible();
  const r = await page.goto(shop('bafokota') + path.replace('track', 'receipt'));
  expect(r!.status()).toBe(404);
});
