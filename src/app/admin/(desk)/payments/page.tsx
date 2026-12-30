import Link from 'next/link';
import { ActionForm } from '@/components/admin';
import { CopyLine } from '@/components/copy';
import { requireStaff } from '@/lib/auth';
import { paystackKeys } from '@/lib/keys';
import { keyMode, testKey } from '@/lib/paystack';
import { demoMode, siteUrl } from '@/lib/tenant';
import { checkPaystack, disconnectPaystack, savePaystack } from '../../actions';

export const metadata = { title: 'Payments' };
const Out = ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href} target="_blank" rel="noreferrer" className="font-bold underline underline-offset-4">{children}</a>;
const Key = ({ label, name, hint, ...p }: { label: string; name: string; hint: string } & React.InputHTMLAttributes<HTMLInputElement>) => <label className="label">{label}<input name={name} type="password" autoComplete="off" spellCheck={false} className="field" {...p} /><span className="font-normal text-muted">{hint}</span></label>;

const status = {
  none: ['Paystack is not connected yet', 'Customers cannot pay online until you finish the steps on this page.'],
  test: ['Connected with a test key', 'You can try it out, but no real money moves. Paste your live key when Paystack has approved your business.'],
  live: ['Paystack is connected', 'Card payments go straight to your own Paystack account. Takeaway Pro never holds your money.'],
  refused: ['Paystack does not accept your saved key', 'Customers cannot pay online. Copy the secret key from Paystack again and paste it below.'],
  unsure: ['Your key is saved', 'We could not reach Paystack just now to check it. Try the check again in a few minutes.'],
} as const;

export default async function Payments() {
  const { tenant: t } = await requireStaff('OWNER');
  const keys = await paystackKeys(t.id), mode = keys && keyMode(keys.secret);
  // Practice sites use made-up keys, so there is nothing to ask Paystack.
  const check = keys && !demoMode() ? await testKey(keys.secret) : 'ok';
  const now = !keys ? 'none' : check === 'refused' ? 'refused' : check === 'unsure' ? 'unsure' : mode!;
  const hook = `${await siteUrl()}/api/webhooks/paystack/${t.slug}`;
  const step = 'grid gap-4 border-t border-line pt-6 pb-8 sm:grid-cols-[52px_minmax(0,1fr)] sm:gap-6';
  const no = 'title grid size-12 place-items-center rounded-full bg-accent text-xl text-onaccent';
  return (
    <div className="mx-auto flex max-w-[980px] flex-col gap-7">
      <h1 className="title text-4xl">Payments</h1>
      <section aria-label="Payment status" className="card flex flex-wrap items-center justify-between gap-5 p-6 sm:p-8">
        <div className="flex max-w-[62ch] items-start gap-4"><span aria-hidden className={`mt-2 size-4 shrink-0 rounded-full ${now === 'live' ? 'bg-[#2f9e44]' : now === 'refused' ? 'bg-alert' : now === 'none' ? 'bg-[#a8a29a]' : 'bg-[#f0b429]'}`} /><div><h2 className="text-2xl font-extrabold">{status[now][0]}</h2><p className="pt-1 text-lg">{status[now][1]}</p>{keys && <p className="pt-1 text-muted">Key ending in {keys.secret.slice(-4)}</p>}</div></div>
        {keys && <ActionForm action={checkPaystack} button="Check the connection"><></></ActionForm>}
      </section>
      <section className="card p-6 sm:p-8">
        <h2 className="text-2xl font-extrabold">{mode === 'live' ? 'How you connected Paystack' : 'Connect Paystack in five steps'}</h2>
        <p className="max-w-[65ch] pt-2 pb-7 text-lg">Paystack takes the card payment on your website and pays the money into your bank account. There is no monthly fee, only a fee on each payment. <Out href="https://paystack.com/za/pricing">See their fees</Out></p>
        <ol>
          <li className={step}><span aria-hidden className={no}>1</span><div className="flex flex-col items-start gap-3"><h3 className="text-xl font-extrabold">Get your papers ready</h3>
            <div className="grid gap-6 sm:grid-cols-2"><div><p className="font-bold">If your business is not registered</p><ul className="list-disc pt-1 pl-5"><li>Your ID</li><li>Your own bank account number</li><li>A bank confirmation letter from the last 6 months</li><li>Proof of address from the last 6 months, if you are a sole proprietor</li></ul><p className="pt-2">The name must be the same on all of them.</p></div>
              <div><p className="font-bold">If it is a registered company</p><ul className="list-disc pt-1 pl-5"><li>Your CIPC certificate and enterprise number</li><li>A bank confirmation letter for the business account, from the last 6 months</li><li>The details of one director</li></ul></div></div>
            <p>You upload these on Paystack&rsquo;s own site. Never send them to us. <Out href="https://support.paystack.com/en/articles/2124418">Paystack&rsquo;s full list</Out></p></div></li>
          <li className={step}><span aria-hidden className={no}>2</span><div className="flex flex-col items-start gap-3"><h3 className="text-xl font-extrabold">Open your Paystack account</h3><p>Choose South Africa as your country and use an email address you check often. Then fill in your business details and upload your papers. Paystack tells you by email when your business is approved.</p><a href="https://dashboard.paystack.com/#/signup" target="_blank" rel="noreferrer" className="btn btn-main">Open Paystack sign-up</a></div></li>
          <li className={step}><span aria-hidden className={no}>3</span><div className="flex min-w-0 flex-col gap-3"><h3 className="text-xl font-extrabold">Give Paystack your website&rsquo;s address</h3><p>In Paystack, open <Out href="https://dashboard.paystack.com/#/settings/developer">Settings, then API Keys &amp; Webhooks</Out>. On the newer Paystack screens it is under Developers, then API configuration. Paste this into the box called Webhook URL and save. It tells your kitchen when an order is paid.</p><CopyLine text={hook} label="Copy the webhook address" /></div></li>
          <li className={step}><span aria-hidden className={no}>4</span><div className="flex min-w-0 flex-col gap-4"><h3 className="text-xl font-extrabold">{keys ? 'Your keys' : 'Paste your secret key here'}</h3><p>On the same Paystack page, copy the Secret Key. A live key starts with <code>sk_live_</code> and takes real money. A test key starts with <code>sk_test_</code> and is only for trying it out. Never send this key to anyone, not on WhatsApp and not to the Takeaway Pro team.</p>
            <ActionForm action={savePaystack} button={keys ? 'Replace key' : 'Connect Paystack'} reset>
              <Key label="Paystack secret key" name="paystack" placeholder={keys ? 'Saved. Paste a new one to replace it.' : 'sk_live_'} hint="We lock it away and never show it again." />
              <Key label="Webhook signing secret, only if Paystack shows one" name="webhook" placeholder={keys?.webhook ? 'Saved. Paste a new one to replace it.' : 'whsec_'} hint="It starts with whsec_. Leave this empty if you do not see one." />
            </ActionForm></div></li>
          <li className={`${step} !pb-0`}><span aria-hidden className={no}>5</span><div className="flex flex-col gap-3"><h3 className="text-xl font-extrabold">Make one small order yourself</h3><p>{t.state === 'ACTIVE' ? 'Order something small on your website and pay with your own card. The order should show under Orders within a minute. You can refund it by declining the order.' : 'Once the Takeaway Pro team has switched your kitchen on, order something small on your website and pay with your own card. The order should show under Orders within a minute. You can refund it by declining the order.'}</p><p>After that you can make promo codes under <Link href="/admin/promotions" className="font-bold underline underline-offset-4">Promotions</Link>. The discount comes off before the customer pays, so it comes out of your side.</p></div></li>
        </ol>
      </section>
      {keys && <details className="card p-6"><summary className="min-h-11 cursor-pointer content-center text-xl font-extrabold">Disconnect Paystack</summary><p className="max-w-[60ch] pt-2 pb-4">This removes your keys from here. Customers cannot pay online, and refunds must be made in Paystack, until you connect again.</p><ActionForm action={disconnectPaystack} button="Disconnect Paystack"><label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="sure" required className="size-5" />I am sure</label></ActionForm></details>}
    </div>
  );
}
