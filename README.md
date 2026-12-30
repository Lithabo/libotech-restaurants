# LiboTech food platform

One app that serves many restaurants. Each restaurant has its own web address, look, menu, staff, customers, vouchers and Paystack account. PostgreSQL itself keeps their data apart.

## Try it on your computer

You need Node 22.18 or newer and PostgreSQL 16 or newer.

1. Create the owner and database once, as a PostgreSQL administrator:
   ```sql
   CREATE ROLE platform_owner LOGIN CREATEROLE PASSWORD 'owner';
   CREATE DATABASE platform OWNER platform_owner;
   ```
2. Copy `.env.example` to `.env`. Fill in `SECRETS_KEY` with the output of `openssl rand -hex 32`, and `CRON_SECRET` with any long random text.
3. Run:
   ```sh
   npm install
   npx prisma generate
   npm run db:migrate
   npm run db:seed
   npm run dev
   ```

| Address | What it is |
| --- | --- |
| http://halfpast.localhost:3000 | Halfpast Grill, the docket look |
| http://bafokota.localhost:3000 | Bafo Kota, the painted wall look |
| http://halfpast.localhost:3000/admin | Staff dashboard. Sign in as `owner@halfpast.example`, `manager@halfpast.example` or `kitchen@halfpast.example` |

The demo password for all staff is `demo-kitchen-2026`. Everything in the demo is made up, and practice payments move no money. Windows users who find `*.localhost` does not open in their browser can use http://localhost:3000, which shows Halfpast Grill.

| http://halfpast-harbour.localhost:3000/admin | A second branch with the same owner. The easiest way in is **Kitchens** on the first one |
| http://kitchens.localhost:3000 | LiboTech's own site, where kitchens apply to join |
| http://kitchens.localhost:3000/control | LiboTech's control page. Sign in as `control@libotech.example` with the same password |

Till PINs in the demo: Lindiwe `2580`, Sibusiso `1470`.

## How a kitchen joins

1. The owner fills in the form on LiboTech's site. The kitchen is made at once, but cannot take orders.
2. They sign in at their own address and add a menu, people and stock.
3. LiboTech approves it on the control page. That switches ordering on and starts 14 free days.

Give someone at LiboTech access with `npm run admin:create -- --email you@example.com --name "Your name"`.
Plans and prices are in `src/lib/plans.ts`. A plan without a price says "Ask us for a price". 

## Paying for a kitchen

A kitchen is paid up to the later of `trialEndsAt` and `paidUntil`. The owner is reminded three days before and on the day. After three full extra days it pauses at 04:00: customers see a short break, the till stops, and the owner lands on **Plan** to pay. Orders that were already paid can still be finished. The rules are in `src/lib/billing.ts` and migration `0013_pay_or_pause`. A kitchen with neither date never pauses.

- **By card:** set `PLATFORM_PAYSTACK_KEY` to the secret key of Takeaway Pro's own Paystack account, and its webhook address to `/api/webhooks/plan` on `PLATFORM_HOST`. The kitchen comes back by itself. This is a different account from the kitchens' own.
- **By bank transfer:** press **Payment arrived** on the kitchen's control page. `PLATFORM_BANK_DETAILS` is the account to pay into, for example `Bank: Name\nAccount number: 123`.
- **Invoices:** each month gets one Takeaway Pro invoice, written with the first reminder and attached to it (`src/lib/plan-invoice.ts`, `invoice-pdf.tsx`, migration `0014_plan_invoices`). The price and plan name come from `src/lib/plans.ts` on that day. One price covers all the kitchens in an owner's group, so they share one due date and one invoice. A payment marks it as paid.
- Reminders go out through the `SIGNUP_ALERT_*` email settings, and to the owner's phone if they switched alerts on.


## Add a restaurant by hand

```sh
npm run tenant:create -- --slug bafo --name "Bafo Kota" --domain bafokota.co.za --theme wall --owner thandi@example.com
```

It prints a first password for the owner. Orders stay paused until the owner resumes them.

## Where things are

| Path | Purpose |
| --- | --- |
| `prisma/migrations/0002_tenant_isolation` | The rules that keep restaurants apart |
| `src/lib/db.ts` | `withTenant`, the only way to reach a restaurant's data |
| `src/lib/pricing.ts` | Every price rule, shared by the cart and the server |
| `src/lib/orders.ts` | Placing, paying, moving and declining orders |
| `src/lib/notify.ts` | WhatsApp and email wording, sending and retries |
| `src/components/hero.tsx`, `src/app/globals.css` | Themes |

New tables that belong to a restaurant need a `tenantId` column, row-level security and the `own_rows` policy. A test fails if one is missing.

Jobs that reach across kitchens (joining, the control page, an owner's kitchens) are database functions in migration `0004_kitchens`. Each one checks the sign-in itself. A kitchen cannot change its own approval, plan or trial.

## Clickable preview

`npm run build && node preview/build.mjs <folder>` bundles the real screens with practice data, so they can be shown without a server or database.

## Test

Create a second database called `platform_test` owned by `platform_owner`, then:

```sh
npm test             # rules, payments, vouchers and restaurant separation
npm run build
npx playwright install chromium
npm run test:e2e     # whole journeys at phone, tablet and desktop sizes
```

Both commands erase and refill `platform_test`.

## Before going live

- Set `PLATFORM_HOST` to LiboTech's address and `KITCHEN_BASE` to the domain kitchens sit under. Point `*.` that domain at the app. Put an address you moved away from in `PLATFORM_OLD_HOSTS`, so its visitors are sent to `PLATFORM_HOST`. First make sure `PLATFORM_HOST` opens the site and is not itself forwarded to the old address, or visitors go round in circles.
- The till records card sales but does not talk to the card machine, and it needs the internet to sell.
- Set `DEMO_MODE` to empty. This turns off practice payments and on-screen codes, and makes sign-in cookies HTTPS-only.
- Use new, strong passwords in both database addresses.
- Host behind a proxy that sets `x-forwarded-for` itself, such as Vercel. Sign-in limits rely on it.
- `vercel.json` calls `/api/cron` once an hour, so the free database can sleep. Make it every minute (`* * * * *`) when Paystack and messages are connected and the database is on a paid plan.
- `/api/cron` needs the header `Authorization: Bearer <CRON_SECRET>`, which Vercel sends by itself. It retries messages and releases unpaid checkouts.
- In each restaurant's Settings, add its Paystack keys and set the webhook address shown there in Paystack.
- WhatsApp needs four approved templates in English: `order_confirmed`, `order_on_the_road`, `order_ready` and `order_declined`. Each takes three values: name, order number, tracking link.
- Turn on daily database backups and practise restoring one.

## Motion

One easing and three speeds, all in `src/app/globals.css` under "Motion": 180 ms for touch, 280 ms for pages and panels, 600 ms for scenery.

- Pages change with React's `<ViewTransition>` in the two `template.tsx` files. Use `next/link` for links between pages, or the page reloads and the transition is lost.
- Add `data-reveal` to anything that should arrive on scroll. `Reveal` in `src/components/motion.tsx` only hides what is below the screen, and only once it runs.
- Parallax uses CSS scroll timelines. Browsers without them show the same page, standing still.
- "Reduce motion" on the visitor's device turns all of it off. `e2e/motion.spec.ts` checks this.
