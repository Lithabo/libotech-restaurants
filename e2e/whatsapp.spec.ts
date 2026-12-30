import { expect, test } from '@playwright/test';
import { shop, staff } from './help';

test('the owner tries the WhatsApp helper, and its link fills the docket', async ({ browser }) => {
  const a = await staff(browser);
  await a.goto(`${shop('halfpast')}/admin/whatsapp`);
  const chat = a.getByRole('log', { name: 'Try-out chat' });
  await a.getByRole('button', { name: 'Start again' }).click();
  const say = async (text: string) => { await a.getByLabel('Your message').fill(text); await a.getByRole('button', { name: 'Send' }).click(); await expect(a.getByText('Typing')).toHaveCount(0); };
  await say('Hi');
  await expect(chat.getByText('welcome to Halfpast Grill')).toBeVisible();
  await say('2 loaded fries');
  await expect(chat.getByText('2 x Loaded fries')).toBeVisible();
  await say('done');
  const page = a.waitForEvent('popup');
  await chat.getByRole('link', { name: /\/w\// }).click();
  const shopPage = await page;
  await expect(shopPage).toHaveURL(/\/checkout$/);
  await expect(shopPage.getByText('Loaded fries').first()).toBeVisible();
  await expect(shopPage.getByText('R144').first()).toBeVisible();
  // It cannot be switched on before a number is connected.
  await a.getByRole('switch', { name: 'WhatsApp ordering' }).click();
  await expect(a.getByText('Connect your WhatsApp number first.')).toBeVisible();
});

test('an old link says so', async ({ page }) => {
  await page.goto('/w/nothing-here');
  await expect(page.getByRole('heading', { name: 'This order link has expired' })).toBeVisible();
});
