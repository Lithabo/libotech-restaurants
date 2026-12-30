import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { shop } from './help';

const shot = (p: Page, name: string) => (process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/${name}-${p.viewportSize()!.width}.png` }) : Promise.resolve());
const good = async (p: Page) => {
  await p.waitForTimeout(700);
  expect((await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([]);
  expect(await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
};
const old = 'demo-kitchen-2026';
const places = [
  { name: 'a kitchen', slug: 'bafokota', path: '/admin', email: 'manager@bafokota.example', cookie: 'staff', change: 'settings' },
  { name: 'the Takeaway Pro team', slug: 'kitchens', path: '/control', email: 'control@libotech.example', cookie: 'libotech', change: 'password' },
];

for (const at of places) test(`${at.name}: show the password, get a clear message, stay signed in and choose a new password`, async ({ page, context }, info) => {
  const home = shop(at.slug) + at.path;
  const next = `${info.project.name} three words`;
  const signIn = async (word: string, stay = false) => {
    await page.goto(`${home}/login`);
    await page.getByLabel('Email').fill(at.email);
    await page.getByLabel('Password').fill(word);
    if (stay) await page.getByLabel('Stay signed in').check();
    await page.getByRole('button', { name: 'Sign in' }).click();
  };
  const days = async () => { const c = (await context.cookies(home)).find((x) => x.name === at.cookie)!; return c.expires < 0 ? 0 : Math.round((c.expires - Date.now() / 1000) / 86_400); };

  await page.goto(`${home}/login`);
  const box = page.getByLabel('Password');
  await box.fill('not the one');
  await expect(box).toHaveAttribute('type', 'password');
  await page.getByRole('button', { name: 'Show password' }).click();
  await expect(box).toHaveAttribute('type', 'text');
  await expect(box).toHaveValue('not the one');
  await good(page); await shot(page, `${at.slug}-shown`);
  await page.getByRole('button', { name: 'Hide password' }).click();
  await expect(box).toHaveAttribute('type', 'password');

  await signIn('not the one');
  await expect(page.getByRole('main').getByRole('alert')).toContainText('That email or password is not right.');
  await good(page); await shot(page, `${at.slug}-wrong`);

  await signIn(old, true);
  await expect(page).toHaveURL(new RegExp(`${at.path}$`));
  expect(await days()).toBe(30);
  await context.clearCookies();
  await signIn(old);
  await expect(page).toHaveURL(new RegExp(`${at.path}$`));
  expect(await days()).toBe(0);
  await context.clearCookies();

  await page.goto(`${home}/login`);
  await page.getByRole('link', { name: 'Forgot password?' }).click();
  await expect(page.getByRole('heading', { name: 'Forgot password' })).toBeVisible();
  await page.getByLabel('Email').fill('nobody@example.com');
  await page.getByRole('button', { name: 'Email me a link' }).click();
  await expect(page.getByText(/If that email is used/)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Practice site: open the link' })).toHaveCount(0);
  await page.getByLabel('Email').fill(at.email);
  await page.getByRole('button', { name: 'Email me a link' }).click();
  const link = page.getByRole('link', { name: 'Practice site: open the link' });
  await expect(link).toBeVisible();
  await good(page); await shot(page, `${at.slug}-forgot`);
  const url = (await link.getAttribute('href'))!;
  expect(url).toContain(`${home}/reset?code=`);
  await page.goto(url);
  await page.getByLabel('New password').fill(next);
  await good(page); await shot(page, `${at.slug}-new`);
  await page.getByRole('button', { name: 'Save and sign in' }).click();
  await expect(page).toHaveURL(new RegExp(`${at.path}$`));

  // The link works once, and only the new password works now.
  await context.clearCookies();
  await page.goto(url);
  await expect(page.getByRole('heading', { name: 'This link is finished' })).toBeVisible();
  await good(page);
  await signIn(old);
  await expect(page.getByRole('main').getByRole('alert')).toContainText('not right');
  await signIn(next);
  await expect(page).toHaveURL(new RegExp(`${at.path}$`));

  // Changing it back while signed in leaves the demo password for the other tests.
  await page.goto(`${home}/${at.change}`);
  await page.getByLabel(/^(Current password|Password now)$/).fill(next);
  await page.getByLabel('New password').fill(old);
  await page.getByRole('button', { name: /^(Change|Save) password$/ }).click();
  await expect(page.getByText(/^Password changed/)).toBeVisible();
});

test('sign-in pauses after too many wrong tries', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'Runs once');
  await page.goto(`${shop('bafokota')}/admin/login`);
  await page.getByLabel('Email').fill('driver@bafokota.example');
  await page.getByLabel('Password').fill('wrong words here');
  const alert = page.getByRole('main').getByRole('alert');
  for (let i = 0; i < 9; i++) { await page.getByRole('button', { name: 'Sign in' }).click(); await expect(page.getByRole('button', { name: 'Sign in' })).toBeEnabled(); await expect(alert).toContainText(i < 8 ? 'not right' : 'sign-in is paused'); }
});
