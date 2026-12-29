import { expect, test } from '@playwright/test';
import { quickOrder, shop, staff } from './help';

test('a visitor asks for a catering price and the owner answers', async ({ page, browser }) => {
  const site = shop('bafokota');
  await page.goto(`${site}/catering`);
  await expect(page.getByRole('heading', { name: 'Ask for a catering price' })).toHaveCount(0);
  const a = await staff(browser, 'bafokota');
  await a.getByRole('link', { name: 'Catering' }).click();
  await a.getByLabel('Take catering requests').check();
  await a.getByRole('button', { name: 'Save catering' }).click();
  await expect(a.getByText('Catering is on your website')).toBeVisible();
  await page.goto(site);
  await page.locator('#catering').getByRole('link', { name: 'Ask for a price' }).click();
  await page.getByLabel('Your name').fill('Nomvula Test');
  await page.getByLabel('Cell number').fill('082 123 4567');
  await page.getByLabel('Date of the function').fill('2031-01-18');
  await page.getByLabel('How many people').fill('60');
  await page.getByLabel('Where is it').fill('Community hall');
  await page.getByLabel('What would you like').fill('<b>Platters</b>');
  await page.getByRole('button', { name: 'Send my request' }).click();
  await expect(page.getByRole('heading', { name: 'Thank you, Nomvula' })).toBeVisible();
  await a.goto(`${site}/admin/catering`);
  await expect(a.getByRole('heading', { name: '60 people on 18 January 2031' })).toBeVisible();
  await expect(a.getByText('<b>Platters</b>')).toBeVisible();
  await expect(a.getByRole('link', { name: 'Answer on WhatsApp' })).toHaveAttribute('href', /wa\.me\/27821234567/);
  await a.getByRole('button', { name: 'Mark Nomvula Test as answered' }).click();
  await expect(a.getByText('No requests waiting')).toBeVisible();
  await a.getByRole('button', { name: 'Delete Nomvula Test' }).click();
  await expect(a.getByText('Nomvula Test')).toHaveCount(0);
  await a.getByLabel('Take catering requests').uncheck();
  await a.getByRole('button', { name: 'Save catering' }).click();
  await expect(a.getByText('Catering is off.', { exact: false }).first()).toBeVisible();
});

test('the front page offers to repeat the last paid order', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Your usual?' })).toHaveCount(0);
  await quickOrder(page, `usual-${Date.now()}@example.com`);
  await page.goto('/');
  await page.getByRole('button', { name: 'Order it again, R274' }).click();
  await expect(page.getByRole('heading', { name: 'Checkout' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Pay R274/ })).toBeVisible();
});

test('the owner puts the delivery areas on the map', async ({ page, browser }) => {
  const a = await staff(browser, 'bafokota');
  await a.goto(`${shop('bafokota')}/admin/hours`);
  await a.getByRole('button', { name: 'Put my areas on the map' }).click();
  await expect(a.getByRole('region', { name: 'Map of your delivery areas' }).locator('.map-pin')).toHaveCount(3);
  await page.goto(`${shop('bafokota')}/#visit`);
  await page.locator('.area-map').scrollIntoViewIfNeeded();
  await expect(page.locator('.map-pin', { hasText: 'Across town' })).toContainText('R30');
});

test('the free meal is off until the owner switches it on', async ({ page, browser }) => {
  await page.goto('/');
  await expect(page.getByText('a meal on us')).toHaveCount(0);
  const a = await staff(browser);
  await a.goto(`${shop('halfpast')}/admin/promotions`);
  await a.getByLabel('Give a free meal').check();
  await a.getByRole('button', { name: 'Save reward' }).click();
  await expect(a.getByText('Free meals are on')).toBeVisible();
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Your tenth order: a meal on us' })).toBeVisible();
  await a.getByLabel('Give a free meal').uncheck();
  await a.getByRole('button', { name: 'Save reward' }).click();
  await expect(a.getByText('Free meals are off')).toBeVisible();
});
