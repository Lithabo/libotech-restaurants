import 'server-only';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { UserError } from './pricing';

export type Result = { ok?: string; error?: string; link?: { href: string; name: string } };
export const text = (f: FormData, k: string) => String(f.get(k) ?? '').trim();
/** Turns expected problems into a message on the form; anything else is logged. */
export async function form(fn: () => Promise<string>, refresh = true): Promise<Result> {
  try { const ok = await fn(); if (refresh) revalidatePath('/', 'layout'); return { ok }; } catch (e) {
    if (e instanceof UserError) return { error: e.message };
    if (e instanceof z.ZodError) return { error: e.issues[0]!.message };
    if ((e as { digest?: string }).digest?.startsWith('NEXT_')) throw e;
    console.error(e);
    return { error: 'That was not saved. Please try again.' };
  }
}
