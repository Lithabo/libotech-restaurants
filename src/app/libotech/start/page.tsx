import type { Metadata } from 'next';
import Link from 'next/link';
import { StartForm } from './view';
import { Foot, Top } from '../top';
import { db } from '@/lib/db';
import { addressOf, kitchenBase } from '@/lib/platform';
import { planName, plans, TRIAL_DAYS, whatsappPlan } from '@/lib/plans';
import { TEAM_WHATSAPP, whatsapp } from '@/lib/social';

export const metadata: Metadata = { title: { absolute: 'Start your kitchen, Takeaway Pro' } };

export default async function Start({ searchParams }: { searchParams: Promise<{ plan?: string; done?: string }> }) {
  const q = await searchParams;
  const chosen = plans.find((p) => p.id === q.plan)?.id;
  const made = q.done ? await db.tenant.findUnique({ where: { slug: q.done }, select: { slug: true, name: true } }) : null;
  const site = made && (await addressOf(`${made.slug}.${kitchenBase()}`));
  return (
    <><Top><Link href="/#signin" className="inline-flex min-h-11 items-center px-4 font-semibold whitespace-nowrap underline-offset-8 hover:underline">Sign in</Link></Top><main className="bg-soft">{made ? (
      <div className="mx-auto flex max-w-2xl flex-col items-start gap-5 px-5 pt-36 pb-20"><h1 className="shout text-[clamp(38px,5vw,64px)]">{made.name} is on our list</h1>
        <p className="text-xl leading-relaxed">The Takeaway Pro team will check your details and switch your kitchen on. Your {TRIAL_DAYS} free days start then, not now.</p><p className="text-xl leading-relaxed">You can sign in already to add your menu, people and stock.</p>
        <a href={`${site}/admin`} className="btn btn-main min-h-15 px-8 text-xl">Set up {made.name}</a><p className="break-all text-muted">Your team signs in at {site}/admin</p>
        <section className="mt-6 flex w-full flex-col items-start gap-4 rounded-[28px] bg-surface p-7"><h2 className="title text-3xl">Want to buy now?</h2><p className="text-lg leading-relaxed">You don&apos;t have to use the free days. Send us a WhatsApp and we&apos;ll reply with an invoice you can pay by bank transfer.</p><a href={whatsapp(TEAM_WHATSAPP, `Hi LiboTech, I signed up ${made.name} on Takeaway Pro and I want to buy now.${chosen ? ` My plan is ${planName(chosen)}.` : ''}`)} target="_blank" rel="noopener noreferrer" className="btn btn-line min-h-14 px-7 text-lg">I want to buy now<span className="sr-only"> (opens WhatsApp in a new tab)</span></a></section></div>
    ) : (
      <div className="mx-auto grid max-w-[1180px] items-start gap-10 px-5 pt-32 pb-12 sm:px-8 lg:grid-cols-[minmax(0,1fr)_620px] lg:gap-16 lg:pt-40 lg:pb-24">
        <div className="flex flex-col gap-5 lg:sticky lg:top-28"><h1 className="shout text-[clamp(38px,4.6vw,62px)]">Open your kitchen here</h1><ol className="text-xl">{['Fill in this form. It takes about 2 minutes.', 'Sign in and add your menu and people.', `The Takeaway Pro team checks your kitchen and switches it on. Your ${TRIAL_DAYS} free days start then.`].map((s, i) => <li key={s} className="flex gap-4 items-baseline border-t border-line py-4"><span className="title text-3xl">{i + 1}</span>{s}</li>)}</ol>
          <section className="rounded-[28px] bg-surface p-6"><h2 className="text-xl font-bold">Want customers to order on WhatsApp?</h2><p className="pt-2 text-lg leading-relaxed text-muted">Choose the {whatsappPlan.name} plan. You can take it with any number of kitchens, even one.{whatsappPlan.monthly === null && ' Ask us for the price.'}</p><p className="pt-3 text-lg leading-relaxed text-muted">You also need your own number that isn&apos;t already on WhatsApp, and your own Meta business account. Meta may charge you for messages, on top of your plan. You can change plan later.</p></section></div>
        <div className="slip p-6 sm:p-9"><StartForm base={kitchenBase()} plan={chosen ?? 'one'} /></div>
      </div>
    )}</main><Foot /></>
  );
}
