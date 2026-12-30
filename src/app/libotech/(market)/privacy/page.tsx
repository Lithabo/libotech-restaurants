export const metadata = { title: 'Privacy' };
const parts: [string, string[]][] = [
  ['Who looks after your information', ['Takeaway Pro is run by LiboTech, part of Lithabo Holdings in South Africa. When you order, the kitchen you order from also gets the details it needs to cook and deliver your food.', 'We follow the Protection of Personal Information Act, known as POPIA.']],
  ['What we keep', ['Your name, cell number, email address, delivery address, and what you ordered, with any note you add.', 'We do not see or keep your card number. You type it on Paystack’s own secure page.', 'Your basket and the list of your past orders are kept on your own phone or computer. Clearing your browser removes them.']],
  ['Why we keep it', ['To make and deliver your order, send your receipt and order updates, fix problems, and keep the sales records the law asks for. The kitchen sends you specials only if you tick the box for them.']],
  ['Who else handles it', ['The kitchen you order from, Paystack for payments, and the companies that host this site and send its messages. Some of them store information outside South Africa, including in Germany. We do not sell your information.']],
  ['Your rights', ['You can ask what we hold about you, ask us to correct it, or ask us to delete it when the law does not need us to keep it. You can also object to how it is used.', 'If you are not happy with our answer, you can complain to the Information Regulator of South Africa at inforegulator.org.za.']],
];
export default function Privacy() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-10 px-5 pt-32 sm:px-8 lg:pt-36">
      <h1 className="shout text-[clamp(36px,4.6vw,64px)]">Privacy</h1>
      {parts.map(([h, ps]) => <section key={h} className="flex flex-col gap-3"><h2 className="title text-2xl">{h}</h2>{ps.map((p) => <p key={p} className="text-lg leading-relaxed">{p}</p>)}</section>)}
      <section className="flex flex-col gap-3"><h2 className="title text-2xl">Ask us</h2><p className="text-lg leading-relaxed">Email <a className="font-bold underline underline-offset-4" href="mailto:info@libotech.ai">info@libotech.ai</a> about anything on this page.</p></section>
    </div>
  );
}
