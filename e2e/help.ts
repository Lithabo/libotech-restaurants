import { expect, type Browser, type Page } from '@playwright/test';

export const shop = (slug: string) => `http://${slug}.localhost:3100`;

export async function staff(browser: Browser, slug = 'halfpast', who = 'owner') {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  await page.goto(`${shop(slug)}/admin`);
  await page.getByLabel('Email').fill(`${who}@${slug}.example`);
  await page.getByLabel('Password').fill('demo-kitchen-2026');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: /on the pass/ })).toBeVisible();
  // Owners and managers land on Today. The board they work from is one tap away.
  const board = page.getByRole('link', { name: 'Open the order board' });
  if (await board.count()) { await board.click(); await expect(page).toHaveURL(/\/admin\/orders$/); await expect(page.getByRole('heading', { name: /on the pass/, level: 1 })).toBeVisible(); }
  return page;
}

export async function addDouble(page: Page) {
  await page.getByRole('button', { name: 'Choose options for Double smash' }).click();
  const sheet = page.getByRole('dialog', { name: 'Double smash' });
  await sheet.getByLabel('Bacon').check();
  await sheet.getByRole('button', { name: 'One more' }).click();
  await sheet.getByRole('button', { name: 'Add for R274' }).click();
  await expect(sheet).toBeHidden();
}

export async function toCheckout(page: Page) {
  const bar = page.getByRole('button', { name: /See your docket/ });
  if ((page.viewportSize()?.width ?? 0) < 1024) { await bar.click(); await page.getByRole('dialog', { name: 'Your order' }).getByRole('link', { name: 'Go to checkout' }).click(); }
  else await page.getByRole('complementary', { name: 'Your order' }).getByRole('link', { name: 'Go to checkout' }).click();
  await expect(page.getByRole('heading', { name: 'Checkout' })).toBeVisible();
}

export async function details(page: Page, email: string) {
  await page.getByLabel('Name', { exact: true }).fill('Zodwa Test');
  await page.getByLabel('Cell number').fill('082 123 4567');
  await page.getByLabel('Email for your receipt').fill(email);
}

/** Collection order, paid. Returns the tracking address. */
export async function quickOrder(page: Page, email: string) {
  await page.goto('/');
  await addDouble(page);
  await toCheckout(page);
  await page.getByRole('button', { name: 'Collection' }).click();
  await details(page, email);
  await page.getByRole('button', { name: /^Pay R/ }).click();
  await page.waitForURL(/pay\/demo/);
  await page.getByRole('button', { name: /^Pay R/ }).click();
  await page.waitForURL(/track/);
  await expect(page.getByText('The kitchen has your order')).toBeVisible();
  return page.url();
}
