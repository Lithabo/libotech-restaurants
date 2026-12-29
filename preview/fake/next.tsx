import type { AnchorHTMLAttributes, MouseEvent } from 'react';
import { s } from '../store';
const place = (href: string) => {
  if (href.startsWith('/admin')) return href.split('/')[2] || 'board';
  if (href.startsWith('/start')) return 'start';
  if (href.startsWith('/control')) return href.slice(1).split('?')[0]!;
  if (href.startsWith('/checkout')) return 'checkout';
  if (href.startsWith('/account')) return s.placed ? 'track' : 'shop';
  return s.client ? 'shop' : 'home';
};
/** Links between pages become views inside the preview. */
export default function Link({ href, prefetch: _p, scroll: _s, onClick, ...p }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; prefetch?: boolean; scroll?: boolean }) {
  const part = href.startsWith('/#') ? href.slice(2) : '';
  const go = (e: MouseEvent<HTMLAnchorElement>) => { onClick?.(e); if (part && s.at !== 'shop' && s.client) { e.preventDefault(); s.jump = part; location.hash = 'shop'; } };
  return <a href={part && s.client ? `#${part}` : `#${place(href)}`} onClick={go} {...p} />;
}
export const usePathname = () => (['till', 'stock', 'people', 'kitchens'].includes(s.at) ? `/admin/${s.at}` : s.at === 'board' ? '/admin' : s.at.startsWith('control') ? `/${s.at}` : '/');
export const useRouter = () => ({ refresh() {}, push(to: string) { location.hash = place(to); } });
export const redirect = () => {};
export const Live = () => null;
