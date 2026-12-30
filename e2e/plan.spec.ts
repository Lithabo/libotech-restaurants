import pg from 'pg';
import { expect, test, type Page } from '@playwright/test';
import { shop, staff } from './help';

const db = new pg.Pool({ connectionString: process.env.TEST_MIGRATE_DATABASE_URL ?? 'postgresql://platform_owner:owner@localhost:5432/platform_test' });
const due = (days: number | null) => db.query(`UPDATE "Tenant" SET "paidUntil" = NULL, "trialEndsAt" = (now() AT TIME ZONE 'UTC') + $1::int * interval '1 day' WHERE "slug" = 'bafokota'`, [days]);
test.afterAll(async () => { await due(null); await db.end(); });
/** Asked for from inside the page, with its own sign-in. */
const kind = (p: Page, url: string) => p.evaluate(async (u) => (await fetch(u)).headers.get('content-type'), url);
const shot = (name: string, project: string) => (process.env.SHOTS ? { path: `${process.env.SHOTS}/${name}-${project}.png` } : null);

test('an unpaid kitchen pauses, the owner pays, and it is back', async ({ browser, page }, info) => {
  const snap = async (p: typeof page, name: string) => { const s = shot(name, info.project.name); if (s) { await p.waitForTimeout(1200); await p.screenshot({ ...s, fullPage: name !== 'customer' }); } };
  await due(2);
  const o = await staff(browser, 'bafokota');
  await o.setViewportSize(info.project.use.viewport!);
  await o.goto(`${shop('bafokota')}/admin`);
  await expect(o.getByText(/Your free days end on/)).toBeVisible();

  await due(-10);
  await page.goto(shop('bafokota'));
  await expect(page.getByRole('heading', { name: 'This kitchen is taking a short break' })).toBeVisible();
  await expect(page.getByText(/paid|pay/i)).toHaveCount(0);
  await snap(page, 'customer');
  await page.goto(`${shop('bafokota')}/checkout`);
  await expect(page).toHaveURL(`${shop('bafokota')}/`);

  await o.goto(`${shop('bafokota')}/admin`);
  await expect(o).toHaveURL(/\/admin\/plan$/);
  await expect(o.getByRole('heading', { name: 'Pay to open your kitchen again' })).toBeVisible();
  await snap(o, 'owner');
  expect(await o.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await o.getByRole('link', { name: 'Orders', exact: false }).first().click();
  await expect(o).toHaveURL(/\/admin\/orders$/);
  await o.goto(`${shop('bafokota')}/admin/plan`);
  const file = (await o.getByRole('link', { name: /^Open invoice TP-/ }).first().getAttribute('href'))!;
  expect(await kind(o, file)).toBe('application/pdf');
  // The short address on the invoice leads to this page.
  const short = await page.request.get('http://localhost:3100/plan/bafokota', { headers: { host: 'kitchens.localhost' }, maxRedirects: 0 });
  expect([short.status(), short.headers().location]).toEqual([307, expect.stringMatching(/bafokota.*\/admin\/plan$/)]);
  // Someone who is not signed in gets the sign-in page.
  expect(await kind(page, file)).not.toBe('application/pdf');
  await o.getByRole('button', { name: 'Pay R299 by card' }).click();
  await o.waitForURL(/pay\/plan/);
  await o.getByRole('button', { name: 'Pay R299' }).click();
  await expect(o.getByText('Your website is on.')).toBeVisible();
  await snap(o, 'paid');
  await page.goto(shop('bafokota'));
  await expect(page.getByRole('heading', { name: 'This kitchen is taking a short break' })).toHaveCount(0);
  await expect(page.locator('#menu')).toBeVisible();
});

test('the team records a bank payment', async ({ page }, info) => {
  await due(-10);
  await page.goto('http://kitchens.localhost:3100/control/login');
  await page.getByLabel('Email').fill('control@libotech.example');
  await page.getByLabel('Password').fill('demo-kitchen-2026');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText(/Paused on .* because it is not paid/)).toBeVisible();
  await page.getByRole('link', { name: 'Open Bafo Kota' }).click();
  await expect(page.getByText('Paused, not paid')).toBeVisible();
  await page.getByRole('button', { name: 'Payment arrived' }).click();
  const s = shot('control', info.project.name); if (s) await page.screenshot({ ...s, fullPage: true });
  await page.getByRole('button', { name: 'Yes, add one month' }).click();
  await expect(page.getByText('One month added.')).toBeVisible();
  const link = await page.getByRole('list', { name: 'Invoices' }).getByRole('link', { name: /paid, due/ }).first().getAttribute('href');
  expect(await kind(page, link!)).toBe('application/pdf');
  await expect(page.getByText(/^Paid until/).first()).toBeVisible();
});
