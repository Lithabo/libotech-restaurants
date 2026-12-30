import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { quickOrder, shop, staff } from './help';

const home = shop('kitchens');
const shot = (p: Page, name: string, fullPage = false) => (process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/${name}-${p.viewportSize()!.width}.png`, fullPage }) : Promise.resolve());
const clean = async (p: Page) => { await p.waitForTimeout(700); expect((await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([]); };
const fits = async (p: Page) => expect(await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

async function control(browser: Browser, like: Page) {
  const a = await (await browser.newContext({ viewport: like.viewportSize()! })).newPage();
  await a.goto(`${home}/control`);
  await a.getByLabel('Email').fill('control@libotech.example');
  await a.getByLabel('Password').fill('demo-kitchen-2026');
  await a.getByRole('button', { name: 'Sign in' }).click();
  await expect(a.getByRole('heading', { name: /^Sold through your kitchens/ })).toBeVisible();
  return a;
}

test('a kitchen joins, LiboTech approves it, and it trades', async ({ page, browser }, info) => {
  const slug = `gogos-${info.project.name}`;
  await page.goto(home);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Run your kitchen from one screen');
  await expect(page.getByText('From R299 a month after your free days.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Our first client: Zip-Naz Foods' })).toBeVisible();
  await expect(page.getByRole('link', { name: /^Visit Zip-Naz/ })).toHaveAttribute('href', 'https://zipnaz.libotech.ai');
  const chat = page.getByRole('link', { name: /^Chat to us on WhatsApp/ });
  await expect(chat).toBeInViewport();
  await expect(chat).toHaveAttribute('href', /^https:\/\/wa\.me\/27764746836\?text=Hi%20LiboTech/);
  await page.getByText('What does it cost?').click();
  await expect(page.getByText('Quick Bite is R299 a month. Full Plate is R599 a month for up to 5 kitchens.')).toBeVisible();
  await page.getByText('What do I need for WhatsApp ordering?').click();
  await expect(page.getByText("comes with the Family Feast plan. You can take that plan with any number of kitchens, even one.")).toBeVisible();
  await expect(page.getByText('your own Meta business account')).toBeVisible();
  await expect(page.getByText('Also for a smaller kitchen that wants WhatsApp ordering')).toBeVisible();
  await fits(page); await clean(page); await shot(page, 'home', true);
  await page.getByRole('link', { name: /Start your 14 free days/ }).click();
  await expect(page.getByRole('heading', { name: 'Want customers to order on WhatsApp?' })).toBeVisible();
  await expect(page.getByText("Choose the Family Feast plan.")).toBeVisible();
  await page.screenshot({ path: `test-results/start-${info.project.name}.png` });
  await expect(page.getByRole('link', { name: /^Chat to us on WhatsApp/ })).toBeVisible();
  await page.getByLabel('Kitchen name').fill("Gogo's Kitchen");
  await expect(page.getByLabel(/^Web address/)).toHaveValue('gogo-s-kitchen');
  await page.getByLabel(/^Web address/).fill('halfpast');
  await page.getByLabel('What kind of kitchen?').selectOption('Home kitchen');
  await page.getByLabel('Street address or area').fill('Demo Town');
  await page.getByLabel('Your name').fill('Gogo Test');
  await page.getByLabel('Phone').fill('082 123 4567');
  await page.getByLabel('Email').fill(`${slug}@example.com`);
  await page.getByLabel(/Choose a password/).fill('three random words');
  await fits(page); await clean(page); await shot(page, 'start', true);
  await page.getByRole('button', { name: 'Send to the Takeaway Pro team' }).click();
  await expect(page.getByText('halfpast.localhost is taken')).toBeVisible();
  await page.getByLabel(/^Web address/).fill(slug);
  await page.getByRole('button', { name: 'Send to the Takeaway Pro team' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('is on our list');
  const buy = page.getByRole('link', { name: /^I want to buy now/ });
  expect(decodeURIComponent((await buy.getAttribute('href'))!)).toBe("https://wa.me/27764746836?text=Hi LiboTech, I signed up Gogo's Kitchen on Takeaway Pro and I want to buy now. My plan is Quick Bite.");
  await fits(page); await clean(page); await shot(page, 'signed-up', true);

  await page.getByRole('link', { name: /^Set up/ }).click();
  await page.getByLabel('Email').fill(`${slug}@example.com`);
  await page.getByLabel('Password').fill('three random words');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('The Takeaway Pro team is checking your kitchen.')).toBeVisible();

  const a = await control(browser, page);
  await expect(a.getByRole('heading', { name: 'Needs you' })).toBeVisible();
  await fits(a); await clean(a); await shot(a, 'control', true);
  await a.getByRole('link', { name: 'Kitchens', exact: true }).click();
  await a.getByLabel('Find a kitchen or owner').fill(slug);
  await expect(a.getByRole('listitem')).toHaveCount(1);
  await fits(a); await clean(a); await shot(a, 'control-kitchens', true);
  await a.getByRole('link', { name: "Gogo's Kitchen" }).click();
  await a.getByRole('button', { name: "Switch on Gogo's Kitchen" }).click();
  await expect(a.getByText('Free trial, 14 days left')).toBeVisible();
  await a.getByRole('button', { name: "Switch off Gogo's Kitchen" }).click();
  await a.getByRole('button', { name: 'Yes, switch off' }).click();
  await expect(a.getByText('Switched off', { exact: true }).first()).toBeVisible();
  await page.reload();
  await expect(page.getByText('The Takeaway Pro team has switched this kitchen off')).toBeVisible();
});

test('Sign in shows new people where to start and takes a team to its own kitchen', async ({ page }) => {
  await page.goto(home);
  await page.getByRole('link', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: "I'm new here" })).toBeInViewport();
  await fits(page); await clean(page); await shot(page, 'signin');
  const box = page.getByLabel(/^Your kitchen's web address or name/), go = page.getByRole('button', { name: 'Go to my sign-in page' });
  await box.fill('no-such-kitchen');
  await go.click();
  await expect(page.getByText(/We can't find that kitchen/)).toBeVisible();
  for (const typed of ['https://halfpast.localhost/menu', 'Halfpast']) {
    await page.goto(`${home}/#signin`);
    await box.fill(typed);
    await go.click();
    await page.waitForURL(`${shop('halfpast')}/admin/login`);
  }
  await page.goto(`${home}/#signin`);
  await page.getByRole('link', { name: 'Start free', exact: true }).last().click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Open your kitchen here');
});

test('LiboTech adds a kitchen for a client, changes it and gives the owner a new password', async ({ page, browser }, info) => {
  const slug = `crisp-${info.project.name}`, a = await control(browser, page);
  await a.getByRole('link', { name: 'Add a kitchen' }).first().click();
  await a.getByLabel('Kitchen name').fill('Crisp Test');
  await a.getByLabel(/^Web address/).fill('halfpast');
  await a.getByLabel('Kind of kitchen').selectOption('Chicken takeaway');
  await a.getByLabel('Look of the website').selectOption('Chilli red and golden yellow');
  await a.getByLabel('Street address or area').fill('Demo Town');
  await a.getByLabel("Owner's name").fill('Thandi Test');
  await a.getByLabel('Phone').fill('082 123 4567');
  await a.getByLabel('Email').fill(`${slug}@example.com`);
  await a.getByLabel(/^Switch it on now/).check();
  await fits(a); await clean(a); await shot(a, 'control-new', true);
  await a.getByRole('button', { name: 'Add kitchen' }).click();
  await expect(a.getByText('halfpast.localhost is taken')).toBeVisible();
  await a.getByLabel(/^Web address/).fill(slug);
  await a.getByRole('button', { name: 'Add kitchen' }).click();
  await expect(a.getByRole('heading', { name: 'Crisp Test is added.' })).toBeVisible();
  await expect(a.getByRole('link', { name: 'Send on WhatsApp' })).toHaveAttribute('href', /^https:\/\/wa\.me\/27821234567\?text=/);
  await fits(a); await clean(a); await shot(a, 'control-login', true);
  const password = () => a.getByRole('region', { name: 'Sign-in details' }).locator('dd').last().textContent();
  const first = (await password())!;

  // The client's website is ready, with the sample menu, photos and special.
  await page.goto(shop(slug));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Crunchy, golden, gone in minutes/);
  await expect(page.getByRole('heading', { name: 'Chicken and salad' })).toBeVisible();
  expect(await page.locator('main img').evaluateAll((x) => Promise.all(x.map(async (i) => (await fetch((i as HTMLImageElement).src)).status)))).toEqual(expect.not.arrayContaining([404]));
  expect(await page.locator('main img').count()).toBeGreaterThan(12);
  await fits(page); await clean(page); await shot(page, 'crisp', true);
  const signIn = async (word: string) => { await page.goto(`${shop(slug)}/admin/login`); await page.getByLabel('Email').fill(`${slug}@example.com`); await page.getByLabel('Password').fill(word); await page.getByRole('button', { name: 'Sign in' }).click(); };
  await signIn(first);
  await expect(page.getByRole('heading', { name: /on the pass/ })).toBeVisible();

  await a.getByRole('link', { name: 'Open Crisp Test' }).click();
  await expect(a.getByRole('heading', { name: 'Crisp Test', level: 1 })).toBeVisible();
  await fits(a); await clean(a); await shot(a, 'control-kitchen', true);
  await a.getByLabel('Address', { exact: true }).fill('5 New Road');
  await a.getByRole('button', { name: 'Save details' }).click();
  await expect(a.getByText('Details saved')).toBeVisible();
  await a.getByLabel('Plan').selectOption('few');
  await expect(a.getByText('Plan changed')).toBeVisible();
  await a.getByRole('button', { name: 'Make a new password' }).click();
  await a.getByRole('button', { name: 'Yes, make one' }).click();
  await expect(a.getByRole('heading', { name: 'Sign-in for Thandi Test' })).toBeVisible();
  const second = (await password())!;
  expect(second).not.toBe(first);
  await page.goto(`${shop(slug)}/admin`);
  await expect(page).toHaveURL(/login/);
  await signIn(first);
  await expect(page.getByText('That email and password do not match.')).toBeVisible();
  await signIn(second);
  await expect(page.getByRole('heading', { name: /on the pass/ })).toBeVisible();
  await page.goto(shop(slug));
  await expect(page.getByText('5 New Road').first()).toBeAttached();
});

test('nobody reaches control without signing in', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'Runs once');
  for (const p of ['', '/kitchens', '/new', '/password', '/kitchens/anything']) { await page.goto(`${home}/control${p}`); await expect(page).toHaveURL(/\/control\/login$/); }
});

test('hides the platform pages from kitchens, and kitchens from the platform', async ({ page }) => {
  for (const url of [`${shop('halfpast')}/libotech/control`, `${home}/admin`, `${home}/libotech`]) expect((await page.goto(url))!.status()).toBe(404);
});

async function pin(p: Page, who: string, digits: string) {
  await p.getByRole('button', { name: new RegExp(`^${who}`) }).click();
  for (const d of digits) await p.getByRole('button', { name: d, exact: true }).click();
}

test('a cashier sells, the kitchen cooks, the stock drops and the till is cashed up', async ({ browser }, info) => {
  const phone = info.project.name === 'phone';
  const till = await staff(browser, 'halfpast', 'till');
  await till.setViewportSize(info.project.use.viewport!);
  await expect(till.getByRole('link', { name: 'Sales' })).toHaveCount(0);
  await till.goto(`${shop('halfpast')}/admin/till`);
  await expect(till.getByRole('heading', { name: 'Who is at the till?' })).toBeVisible();
  const [who, code] = phone ? ['Lindiwe', '2580'] : ['Sibusiso', '1470'];
  await pin(till, who, '1111');
  await expect(till.getByText('That PIN is not right.')).toBeVisible();
  await clean(till); await shot(till, 'pin');
  for (const d of code) await till.getByRole('button', { name: d, exact: true }).click();
  await till.getByLabel('Cash in the drawer, in rand').fill('500');
  await till.getByRole('button', { name: 'Open the till' }).click();
  await expect(till.getByText(`${who} is on the till`)).toBeVisible();
  await till.getByRole('button', { name: /^Double smash/ }).click();
  const sheet = till.getByRole('dialog', { name: 'Double smash' });
  await sheet.getByLabel('Bacon').check();
  await sheet.getByRole('button', { name: 'Add for R137' }).click();
  await expect(sheet).toBeHidden();
  await till.getByRole('button', { name: 'Drinks', exact: true }).click();
  await till.getByRole('button', { name: /^Cola/ }).click();
  await till.getByRole('button', { name: 'Eat in' }).click();
  await till.getByLabel('Table').selectOption('Table 4');
  await fits(till); await clean(till); await shot(till, 'till', phone);
  await till.getByRole('button', { name: 'Cash', exact: true }).click();
  await till.getByRole('button', { name: 'R200' }).click();
  await expect(till.getByText('Give R41 change')).toBeVisible();
  const number = (await till.getByText(/^No\. \d{4}$/).textContent())!.replace('No. ', '');

  const cook = await staff(browser, 'halfpast', 'kitchen');
  const slip = cook.getByRole('article').filter({ hasText: number });
  await expect(slip).toContainText('Table 4');
  await shot(cook, 'board');
  await slip.getByRole('button', { name: `Accept order, ${number}` }).click();
  await cook.goto(`${shop('halfpast')}/admin/stock`);
  await expect(cook.getByText(/things are running low/)).toBeVisible();
  await cook.getByRole('button', { name: 'Update Cola 330 ml' }).click();
  await cook.getByLabel('What happened?').selectOption('I counted what is here');
  await cook.getByLabel(/^Counted/).fill('50');
  await cook.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(cook.getByText('Cola 330 ml: 50 in stock')).toBeVisible();

  await till.getByRole('button', { name: 'Cash up' }).click();
  await till.getByLabel('Cash counted, in rand').fill('649');
  await till.getByRole('button', { name: 'Close the till' }).click();
  await expect(till.getByRole('heading', { name: 'The drawer is R10 short' })).toBeVisible();
  await clean(till); await shot(till, 'cashup');
  await till.getByRole('link', { name: 'Finish' }).click();
  await expect(till.getByRole('heading', { name: 'Who is at the till?' })).toBeVisible();
});

test('drivers see only deliveries that are ready', async ({ browser, page }, info) => {
  test.skip(info.project.name !== 'desktop', 'Runs once');
  await quickOrder(page, 'driver@example.com');
  const d = await (await browser.newContext()).newPage();
  await d.goto(`${shop('halfpast')}/admin`);
  await d.getByLabel('Email').fill('driver@halfpast.example');
  await d.getByLabel('Password').fill('demo-kitchen-2026');
  await d.getByRole('button', { name: 'Sign in' }).click();
  await expect(d.getByRole('heading', { name: '0 orders to deliver' })).toBeVisible();
  for (const p of ['till', 'stock', 'sales', 'people', 'kitchens', 'menu']) { await d.goto(`${shop('halfpast')}/admin/${p}`); await expect(d).toHaveURL(/\/admin$/); }
});

test('the owner adds people, links stock, and steps between kitchens', async ({ browser }, info) => {
  const o = await staff(browser);
  await o.setViewportSize(info.project.use.viewport!);
  const go = (p: string) => o.goto(`${shop('halfpast')}/admin/${p}`);
  await go('people'); await fits(o); await clean(o); await shot(o, 'people', true);
  const who = `Themba ${info.project.name}`;
  await o.getByLabel('Name', { exact: true }).fill(who);
  await o.getByLabel('Till PIN, 4 digits').fill('1234');
  await o.getByRole('button', { name: 'Add them' }).click();
  await expect(o.getByText('harder to guess')).toBeVisible();
  await o.getByLabel('Till PIN, 4 digits').fill('8362');
  await o.getByRole('button', { name: 'Add them' }).click();
  await expect(o.getByText(`${who} can use the till with their PIN.`)).toBeVisible();

  await go('stock'); await fits(o); await clean(o); await shot(o, 'stock', true);
  await o.getByLabel('Name', { exact: true }).fill(`Bacon ${info.project.name}`);
  await o.getByLabel('Counted in').selectOption('Kilograms');
  await o.getByLabel(/^In stock now/).fill('2,5');
  await o.getByRole('button', { name: 'Add ingredient' }).click();
  await expect(o.getByText('2.5 kg')).toBeVisible();

  await go('sales'); await expect(o.getByRole('heading', { name: 'Cash-ups' })).toBeVisible(); await shot(o, 'sales', true);
  await go('kitchens'); await fits(o); await clean(o); await shot(o, 'kitchens', true);
  const name = `Halfpast ${info.project.name}`;
  await o.getByLabel('Kitchen name').fill(name);
  await o.getByRole('button', { name: 'Add kitchen' }).click();
  await expect(o.getByText(`${name} is added.`)).toBeVisible();
  await o.getByRole('button', { name: `Copy this menu to ${name}` }).click();
  await expect(o.getByText(`meals copied to ${name}`)).toBeVisible();
  await o.getByRole('button', { name: `Open ${name}` }).click();
  await expect(o).toHaveURL(new RegExp(`halfpast-${info.project.name}.localhost`));
  await o.goto(o.url().replace(/\/admin.*/, '/admin/menu'));
  await expect(o.getByText('Double smash')).toBeVisible();
});
