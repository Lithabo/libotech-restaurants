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

## Add a restaurant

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

- Set `DEMO_MODE` to empty. This turns off practice payments and on-screen codes, and makes sign-in cookies HTTPS-only.
- Use new, strong passwords in both database addresses.
- Host behind a proxy that sets `x-forwarded-for` itself, such as Vercel. Sign-in limits rely on it.
- Call `/api/cron` every minute with the header `Authorization: Bearer <CRON_SECRET>`. It retries messages and releases unpaid checkouts.
- In each restaurant's Settings, add its Paystack keys and set the webhook address shown there in Paystack.
- WhatsApp needs four approved templates in English: `order_confirmed`, `order_on_the_road`, `order_ready` and `order_declined`. Each takes three values: name, order number, tracking link.
- Turn on daily database backups and practise restoring one.

## Motion

One easing and three speeds, all in `src/app/globals.css` under "Motion": 180 ms for touch, 280 ms for pages and panels, 600 ms for scenery.

- Pages change with React's `<ViewTransition>` in the two `template.tsx` files. Use `next/link` for links between pages, or the page reloads and the transition is lost.
- Add `data-reveal` to anything that should arrive on scroll. `Reveal` in `src/components/motion.tsx` only hides what is below the screen, and only once it runs.
- Parallax uses CSS scroll timelines. Browsers without them show the same page, standing still.
- "Reduce motion" on the visitor's device turns all of it off. `e2e/motion.spec.ts` checks this.
