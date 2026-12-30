import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { hostOf } from '@/lib/plan-invoice';

/** The short address on invoices and reminders. It opens the owner's plan page on their kitchen's own address, where they sign in. */
export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const t = await db.tenant.findUnique({ where: { slug: (await params).slug }, select: { id: true } });
  const host = t && (await hostOf(t.id));
  return host ? NextResponse.redirect(`https://${host}/admin/plan`, 307) : new NextResponse('No such kitchen', { status: 404 });
}
