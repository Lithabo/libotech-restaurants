import { NextResponse, type NextRequest } from 'next/server';

/** LiboTech's own address shows the platform pages in src/app/libotech. Every other address is a kitchen. */
export function proxy(req: NextRequest) {
  const host = (req.headers.get('host') ?? '').split(':')[0]!.toLowerCase();
  // The private test version has one address, and shows the shared site on it.
  const platform = process.env.TEST_SITE === '1' || host === (process.env.PLATFORM_HOST ?? 'kitchens.localhost').toLowerCase();
  const url = req.nextUrl.clone();
  const inside = url.pathname === '/libotech' || url.pathname.startsWith('/libotech/');
  if (!platform && !inside) return NextResponse.next();
  url.pathname = platform && !inside ? `/libotech${url.pathname === '/' ? '' : url.pathname}` : '/not-here';
  return NextResponse.rewrite(url);
}

export const config = { matcher: ['/((?!_next/|api/|icon.svg|kitchens/).*)'] };
