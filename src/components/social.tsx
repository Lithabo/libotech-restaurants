import { whatsapp } from '@/lib/social';
import type { Tenant } from '@/lib/tenant';

export const Chat = () => <Mark><path d="M3.500 20.500l1.300-4.300a8.500 8.500 0 1 1 3.100 3z" /><path d="M9 8.500c-.500 3 3.500 7 6.500 6.500l.700-1.900-2-1.100-1 .900c-1-.400-1.800-1.200-2.200-2.200l.900-1-1.100-2z" /></Mark>;
export const Phone = () => <Mark><path d="M5 4h4l1.700 4.500-2.200 1.600a12 12 0 0 0 5.400 5.400l1.600-2.200L20 15v4a1.500 1.500 0 0 1-1.700 1.500C10.500 19.800 4.200 13.500 3.500 5.700A1.500 1.500 0 0 1 5 4z" /></Mark>;
const Mark = ({ children }: { children: React.ReactNode }) => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0">{children}</svg>;

/** WhatsApp and Instagram, each shown only when the owner has filled it in. */
export function Social({ t, className = 'btn btn-line' }: { t: Tenant; className?: string }) {
  return (
    <>
      {t.whatsapp && <a href={whatsapp(t.whatsapp, `Hi ${t.name}`)} target="_blank" rel="noreferrer" className={`${className} gap-2.5`}><Chat />WhatsApp</a>}
      {t.instagram && <a href={`https://www.instagram.com/${t.instagram}/`} target="_blank" rel="noreferrer" className={`${className} gap-2.5`}><Mark><rect x="3.500" y="3.500" width="17" height="17" rx="5" /><circle cx="12" cy="12" r="4" /><path d="M16.800 7.200h.01" /></Mark>Instagram</a>}
    </>
  );
}

type Shop = { name: string; whatsapp: string };
/** Starts a WhatsApp message about one meal. */
export const mealChat = (t: Shop, meal: string) => ({ href: whatsapp(t.whatsapp, `Hi ${t.name}, I would like to order: ${meal}. What is today's price?`), target: '_blank', rel: 'noreferrer' });
