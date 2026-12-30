import { expect, test } from '@playwright/test';
import { addDouble, toCheckout } from './help';

test('offers meals that go with the order, in the docket and at checkout', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('region', { name: 'Goes well with your order' })).toHaveCount(0);
  await addDouble(page);
  const phone = page.viewportSize()!.width < 1024;
  if (phone) await page.getByRole('button', { name: /See your docket/ }).click();
  const docket = phone ? page.getByRole('dialog', { name: 'Your order' }) : page.getByRole('complementary', { name: 'Your order' });
  const ideas = docket.getByRole('region', { name: 'Goes well with your order' });
  await expect(ideas.getByRole('listitem')).toHaveCount(3);
  await expect(ideas).not.toContainText('Double smash');
  if (phone) await docket.getByRole('button', { name: 'Back to the menu' }).click();
  await toCheckout(page);
  const here = page.getByRole('main').getByRole('region', { name: 'Goes well with your order' });
  // A meal with choices opens its sheet on top of the checkout, and adding it must not send the order.
  await here.getByRole('button', { name: /choose options/ }).first().click();
  const sheet = page.getByRole('dialog');
  await sheet.getByRole('button', { name: /^Add for/ }).click();
  await expect(sheet).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Checkout' })).toBeVisible();
  await expect(page.getByRole('main').getByRole('alert')).toHaveCount(0);
  const plain = here.getByRole('button', { name: /add to your order/ }).first();
  const name = (await plain.getAttribute('aria-label'))!.replace(', add to your order', '');
  await plain.click();
  await expect(page.getByRole('main').getByRole('button', { name: `One more ${name}` })).toBeVisible();
  await expect(here).not.toContainText(name);
});
