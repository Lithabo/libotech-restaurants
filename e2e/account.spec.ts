import { expect, test } from '@playwright/test';
import { quickOrder, staff } from './help';

test('signs in with a code, sees the order, earns points, spends them and orders again', async ({ page, browser }) => {
  const email = `regular-${Date.now()}@example.com`;
  await quickOrder(page, email);
  const number = (await page.getByRole('heading', { level: 1 }).textContent())!.replace('No. ', '');
  const kitchen = await staff(browser);
  for (const step of ['Accept order', 'Mark ready', 'Hand over']) await kitchen.getByRole('button', { name: `${step}, ${number}` }).click();
  await expect(page.getByText('Done. Enjoy it hot')).toBeVisible();

  await page.goto('/account');
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Send my code' }).click();
  const code = (await page.getByText(/Your code is \d{6}/).textContent())!.match(/\d{6}/)![0];
  await page.getByLabel('Code').fill(code === '000000' ? '111111' : '000000');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('That code is wrong')).toBeVisible();
  await page.getByLabel('Code').fill(code);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Hello, Zodwa' })).toBeVisible();
  await expect(page.getByText('274', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Order again' }).click();
  await page.getByLabel(/Use my 274 points, worth R13.70/).check();
  await page.getByRole('button', { name: 'Pay R260.30' }).click();
  await page.getByRole('button', { name: 'Pay R260.30' }).click();
  await expect(page.getByText('274 points')).toBeVisible();
});
