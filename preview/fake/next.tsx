import type { AnchorHTMLAttributes } from 'react';
/** Links between pages become views inside the preview. */
export default function Link({ href, prefetch: _p, scroll: _s, ...p }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; prefetch?: boolean; scroll?: boolean }) { const to = href.startsWith('/start') ? '#start' : href.startsWith('/control') ? '#control' : '#home'; return <a href={to} {...p} />; }
export const usePathname = () => '/';
export const useRouter = () => ({ refresh() {} });
export const Live = () => null;
