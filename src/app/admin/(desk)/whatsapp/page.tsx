import { ActionForm, Toggle } from '@/components/admin';
import { CopyLine } from '@/components/copy';
import { requireStaff } from '@/lib/auth';
import { withTenant } from '@/lib/db';
import { hasWhatsapp, planName, whatsappPlan } from '@/lib/plans';
import { TEAM_WHATSAPP, whatsapp } from '@/lib/social';
import { siteUrl } from '@/lib/tenant';
import { verifyToken } from '@/lib/whatsapp';
import { disconnectWhatsapp, saveWhatsapp, switchBot } from '../../whatsapp-actions';
import { TryChat } from './try-chat';

export const metadata = { title: 'WhatsApp' };
const Out = ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href} target="_blank" rel="noreferrer" className="font-bold underline underline-offset-4">{children}</a>;
const saved = (on: unknown) => (on ? 'Saved. Paste a new one to replace it.' : 'Not connected yet');

export default async function Whatsapp() {
  const { tenant: t } = await requireStaff('OWNER');
  const s = await withTenant(t.id, (tx) => tx.tenantSecret.findUnique({ where: { tenantId: t.id } }));
  const ready = !!(s?.whatsappPhoneId && s.whatsappTokenEnc && s.whatsappSecretEnc);
  const inPlan = hasWhatsapp(t.plan);
  const step = 'grid gap-4 border-t border-line pt-6 pb-8 sm:grid-cols-[52px_minmax(0,1fr)] sm:gap-6';
  const no = 'title grid size-12 place-items-center rounded-full bg-accent text-xl text-onaccent';
  return (
    <div className="mx-auto flex max-w-[1080px] flex-col gap-7">
      <h1 className="title text-4xl">WhatsApp</h1>
      <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)]">
        <section aria-label="WhatsApp ordering" className="card flex flex-col items-start gap-4 p-6 sm:p-8">
          <h2 className="text-2xl font-extrabold">Orders on WhatsApp</h2>
          <p className="text-lg">Customers send your number a message and an automatic helper answers at once. It shows the menu, takes the order and sends a link to pay. Paid orders come in with your other orders.</p>
          <ul className="list-disc space-y-1 pl-5"><li>Asks for choices, such as heat or size.</li><li>Leaves out meals that are sold out.</li><li>Tells people your hours and how their order is doing.</li></ul>
          {inPlan ? <><Toggle on={t.whatsappBot} label="WhatsApp ordering" yes="Answering customers" no="Switched off" action={switchBot} />
          <p className="text-muted">{ready ? 'Your number is connected.' : 'First connect a number with the steps below. You can try the helper before that.'}</p></> : <><p className="font-bold">This comes with the {whatsappPlan.name} plan. {t.name} is on {planName(t.plan)}, so the helper won&apos;t answer customers. You can still try it here.</p><a href={whatsapp(TEAM_WHATSAPP, `Hi Takeaway Pro, I want WhatsApp ordering for ${t.name}. Please tell me about the ${whatsappPlan.name} plan.`)} target="_blank" rel="noreferrer" className="btn btn-main">Ask about {whatsappPlan.name}<span className="sr-only"> (opens WhatsApp in a new tab)</span></a></>}
        </section>
        <section aria-label="Try it" className="flex flex-col gap-3"><h2 className="sr-only">Try it</h2><TryChat name={t.name} /></section>
      </div>
      <section className="card p-6 sm:p-8">
        <h2 className="text-2xl font-extrabold">Connect your number</h2>
        <p className="max-w-[65ch] pt-2 pb-7 text-lg">Meta, the company behind WhatsApp, runs this service and charges you directly for messages. <Out href="https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing">See their prices</Out>{!inPlan && ' On your plan, a connected number sends customers their order updates. It does not take orders.'}</p>
        <ol>
          <li className={step}><span aria-hidden className={no}>1</span><div className="flex flex-col items-start gap-3"><h3 className="text-xl font-extrabold">Choose a number</h3><p>Use a number that is not on the WhatsApp app now, such as a new SIM card. It must be able to get an SMS or a call once. Once it is connected here, it no longer works in the app on a phone.</p></div></li>
          <li className={step}><span aria-hidden className={no}>2</span><div className="flex flex-col items-start gap-3"><h3 className="text-xl font-extrabold">Open a Meta developer account</h3><p>Create an app, choose WhatsApp for it, and add your number and a way to pay.</p><a href="https://developers.facebook.com/apps/" target="_blank" rel="noreferrer" className="btn btn-main">Open Meta for Developers</a></div></li>
          <li className={step}><span aria-hidden className={no}>3</span><div className="flex min-w-0 flex-col gap-3"><h3 className="text-xl font-extrabold">Paste your three keys here</h3><p>The first two are on the WhatsApp setup page of your app. The app secret is under App settings, then Basic. Use a permanent access token, because the one shown first stops working after a day. We lock the keys away and never show them again.</p>
            <ActionForm action={saveWhatsapp} button="Save keys" reset>
              <label className="label">Phone number ID<input name="phoneId" inputMode="numeric" autoComplete="off" placeholder={s?.whatsappPhoneId ?? 'Not connected yet'} className="field" /></label>
              <label className="label">Access token<input name="token" type="password" autoComplete="off" placeholder={saved(s?.whatsappTokenEnc)} className="field" /></label>
              <label className="label">App secret<input name="secret" type="password" autoComplete="off" placeholder={saved(s?.whatsappSecretEnc)} className="field" /></label>
            </ActionForm></div></li>
          <li className={step}><span aria-hidden className={no}>4</span><div className="flex min-w-0 flex-col gap-3"><h3 className="text-xl font-extrabold">Tell Meta where to send messages</h3><p>In your app, open the WhatsApp configuration page. Paste these two under Webhook and save, then subscribe to the field called messages.</p>
            <p className="font-bold">Callback URL</p><CopyLine text={`${await siteUrl()}/api/webhooks/whatsapp/${t.slug}`} label="Copy the callback URL" /><p className="font-bold">Verify token</p><CopyLine text={verifyToken(t.id)} label="Copy the verify token" /></div></li>
          {inPlan && <li className={`${step} !pb-0`}><span aria-hidden className={no}>5</span><div className="flex flex-col gap-3"><h3 className="text-xl font-extrabold">Switch it on and say hi</h3><p>Switch on Orders on WhatsApp at the top of this page, then send Hi to your number from your own phone.</p></div></li>}
        </ol>
      </section>
      {(s?.whatsappPhoneId || s?.whatsappTokenEnc || s?.whatsappSecretEnc) && <details className="card p-6"><summary className="min-h-11 cursor-pointer content-center text-xl font-extrabold">Disconnect WhatsApp</summary><p className="max-w-[60ch] pt-2 pb-4">This removes your keys from here. The helper stops answering and order updates stop going out on WhatsApp.</p><ActionForm action={disconnectWhatsapp} button="Disconnect WhatsApp"><label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="sure" required className="size-5" />I am sure</label></ActionForm></details>}
    </div>
  );
}
