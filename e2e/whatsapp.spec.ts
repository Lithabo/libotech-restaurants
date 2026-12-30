import { expect, test } from '@playwright/test';
import pg from 'pg';
import { shop, staff } from './help';

test('the owner tries the WhatsApp helper, and its link fills the docket', async ({ browser }, info) => {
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
  // This kitchen's plan does not have it, so it can only be tried.
  await expect(a.getByText(/^This comes with the .* plan\. Halfpast Grill is on Main Course/)).toBeVisible();
  await expect(a.getByRole('switch', { name: 'WhatsApp ordering' })).toHaveCount(0);
  await a.screenshot({ path: `test-results/plan-${info.project.name}.png`, fullPage: true });
  // On a plan that has it, it cannot be switched on before a number is connected.
  const db = new pg.Client(process.env.TEST_MIGRATE_DATABASE_URL ?? 'postgresql://platform_owner:owner@localhost:5432/platform_test');
  await db.connect();
  const plan = (id: string) => db.query(`UPDATE "Tenant" SET "plan" = $1 WHERE "slug" = 'halfpast'`, [id]);
  await plan('many');
  await a.reload();
  await a.getByRole('switch', { name: 'WhatsApp ordering' }).click();
  await expect(a.getByText('Connect your WhatsApp number first.')).toBeVisible();
  await plan('few'); await db.end();
});

test('an old link says so', async ({ page }) => {
  await page.goto('/w/nothing-here');
  await expect(page.getByRole('heading', { name: 'This order link has expired' })).toBeVisible();
});
