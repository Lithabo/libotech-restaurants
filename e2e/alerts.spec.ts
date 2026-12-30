import { expect, test } from '@playwright/test';
import { quickOrder, shop, staff } from './help';

test('a customer asks to be told, and the open page plays a sound when the food is ready', async ({ page, browser }) => {
  await page.addInitScript(() => {
    // A phone that cannot get alerts, such as an iPhone's browser.
    delete (window as { PushManager?: unknown }).PushManager;
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...a) { (window as { notes?: number }).notes = ((window as { notes?: number }).notes ?? 0) + 1; return start.apply(this, a); };
  });
  await quickOrder(page, `alert-${Date.now()}@example.com`);
  await page.getByRole('button', { name: 'Tell me when it is ready' }).click();
  await expect(page.getByText('Keep this page open. It will play a sound when your order is ready.')).toBeVisible();
  const number = (await page.getByRole('heading', { level: 1 }).textContent())!.replace('No. ', '');
  const kitchen = await staff(browser);
  await kitchen.getByRole('button', { name: `Accept order, ${number}` }).click();
  await expect(page.getByText('Your food is being made')).toBeVisible();
  expect(await page.evaluate(() => (window as { notes?: number }).notes ?? 0)).toBe(0);
  await kitchen.getByRole('button', { name: `Mark ready, ${number}` }).click();
  await expect(page.getByText('Your order is ready', { exact: true })).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as { notes?: number }).notes ?? 0)).toBe(4);
  await expect(page.getByText('Keep this page open')).toHaveCount(0);
});

test('an alert shows on the phone and opens the order', async ({ browser }) => {
  const context = await browser.newContext({ permissions: ['notifications'] }), page = await context.newPage();
  await page.goto(`${shop('halfpast')}/`);
  const id = await page.evaluate(async () => { const r = await navigator.serviceWorker.register('/sw.js'); await navigator.serviceWorker.ready; return r.scope; });
  const cdp = await context.newCDPSession(page);
  const found = new Promise<string>((ok) => cdp.on('ServiceWorker.workerRegistrationUpdated', (e) => { const r = e.registrations.find((x) => x.scopeURL === id); if (r) ok(r.registrationId); }));
  await cdp.send('ServiceWorker.enable');
  await cdp.send('ServiceWorker.deliverPushMessage', { origin: new URL(id).origin, registrationId: await found, data: JSON.stringify({ title: 'Order 0042 is ready', body: 'Ready to collect.', url: '/track/x', tag: 'x', icon: '/icon.svg' }) });
  await expect.poll(() => page.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map((n) => [n.title, n.body, n.data.url]))).toEqual([['Order 0042 is ready', 'Ready to collect.', '/track/x']]);
  await context.close();
});

test('the owner sets up the daily summary and sees what it says', async ({ browser }) => {
  const a = await staff(browser, 'bafokota');
  await a.getByRole('link', { name: 'Sales' }).click();
  const card = a.getByRole('region', { name: 'Daily summary' });
  await expect(card.getByText('This is off.', { exact: false })).toBeVisible();
  await expect(card.getByText(/^You sold R|^No sales/)).toBeVisible();
  await card.getByRole('button', { name: 'Send me this now' }).click();
  await expect(card.getByText('First add an email address or switch on this phone.')).toBeVisible();
  await card.getByLabel('Send it every day').check();
  await card.getByLabel('Soon after').selectOption({ label: '22:00' });
  await card.getByLabel('Also by email').fill('owner@bafokota.example');
  await card.getByRole('button', { name: 'Save daily summary' }).click();
  await expect(card.getByText('Saved. Your summary comes every day you are open')).toBeVisible();
  await card.getByRole('button', { name: 'Send me this now' }).click();
  await expect(card.getByText('On its way')).toBeVisible();
  // Leave it as it was found, for the next screen size.
  await card.getByLabel('Send it every day').uncheck();
  await card.getByLabel('Also by email').fill('');
  await card.getByRole('button', { name: 'Save daily summary' }).click();
  await expect(card.getByText('The daily summary is off')).toBeVisible();
  expect(await a.evaluate(async () => (await fetch('/api/staff-app')).json())).toMatchObject({ start_url: '/admin', display: 'standalone' });
});
