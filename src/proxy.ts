import { NextResponse, type NextRequest } from 'next/server';
import { isPlatform, movedTo } from '@/lib/platform-host';

/** LiboTech's own address shows the platform pages in src/app/libotech. Every other address is a kitchen. */
export function proxy(req: NextRequest) {
  const host = req.headers.get('host') ?? '';
  const moved = movedTo(host, req.method, req.nextUrl.pathname + req.nextUrl.search);
  if (moved) return NextResponse.redirect(moved, 307);
  const platform = isPlatform(host);
  const url = req.nextUrl.clone();
  const inside = url.pathname === '/libotech' || url.pathname.startsWith('/libotech/');
  if (!platform && !inside) return NextResponse.next();
  url.pathname = platform && !inside ? `/libotech${url.pathname === '/' ? '' : url.pathname}` : '/not-here';
  return NextResponse.rewrite(url);
}

export const config = { matcher: ['/((?!_next/|api/|icon.svg|kitchens/).*)'] };
