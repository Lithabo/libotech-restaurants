import Link from 'next/link';
import { Icon } from '@/components/icons';
import { TEAM_WHATSAPP, whatsapp } from '@/lib/social';

/** A rounded bar that floats over the page and stays in reach. */
export function Top({ children }: { children?: React.ReactNode }) {
  return (
    <header className="sticky top-3 z-20 -mb-20 h-20 px-3 sm:top-4 sm:px-6"><div className="mx-auto flex min-h-16 max-w-[1320px] items-center justify-between gap-x-3 rounded-full bg-surface py-2 pr-2 pl-5 text-ink shadow-[0_1px_2px_rgb(12_53_41/0.12),0_18px_40px_-20px_rgb(12_53_41/0.55)] sm:pl-7">
      <Link href="/" className="title text-base leading-tight sm:text-xl sm:whitespace-nowrap">Takeaway Pro</Link>
      {children}
    </div></header>
  );
}
/** Starts with "Hi LiboTech" because the assistant on that number only answers messages that do. */
const hello = whatsapp(TEAM_WHATSAPP, 'Hi LiboTech, I have a question about Takeaway Pro.');

/** The chat link floats on the selling page. Beside a form it stays in the footer, so it never covers a field. */
export function Foot({ floatChat = false }: { floatChat?: boolean }) {
  const quiet = 'inline-flex min-h-11 items-center underline-offset-4 hover:underline';
  return <footer className={`bg-page text-ink ${floatChat ? 'pb-20' : ''}`}><div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-x-8 gap-y-3 px-5 py-9 sm:px-8"><p>© 2017 Lithabo Holdings. Developed by the Takeaway Pro Team.</p><nav aria-label="More" className="flex flex-wrap gap-x-6 font-semibold">
    <a href={hello} target="_blank" rel="noopener noreferrer" className={floatChat ? 'btn btn-main fixed right-4 bottom-4 z-20 min-h-14 border-2 border-surface shadow-[0_18px_40px_-16px_rgb(12_53_41/0.7)] sm:right-6 sm:bottom-6' : quiet}>{floatChat && <Icon name="WhatsApp" />}Chat to us on WhatsApp<span className="sr-only"> (opens in a new tab)</span></a>
    <Link className={quiet} href="/control" prefetch={false}>Takeaway Pro staff</Link></nav></div></footer>;
}
