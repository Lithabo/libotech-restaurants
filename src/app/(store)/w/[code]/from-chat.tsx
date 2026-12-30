'use client';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useCart } from '@/components/cart';
import type { ChatLine } from '@/lib/chat';

export function FromChat({ lines }: { lines: ChatLine[] }) {
  const { ready, replace } = useCart(), router = useRouter();
  useEffect(() => {
    if (!ready) return;
    replace(lines.map((l) => ({ ...l, note: '' })));
    router.replace('/checkout');
  }, [ready, replace, lines, router]);
  return <main className="mx-auto flex min-h-[60vh] max-w-xl items-center justify-center p-6"><p role="status" className="title text-3xl">Getting your order</p></main>;
}
