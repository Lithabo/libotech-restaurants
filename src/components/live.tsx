'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

/** Keeps a page current. Falls back to a check every 10 seconds when the live link drops. */
export function Live({ url, offlineText }: { url: string; offlineText: string }) {
  const router = useRouter();
  const [online, setOnline] = useState(true);
  useEffect(() => {
    let last = '';
    let heard = Date.now();
    const es = new EventSource(url);
    es.onopen = () => { heard = Date.now(); setOnline(true); };
    es.onmessage = (e) => { heard = Date.now(); if (last !== e.data) router.refresh(); last = e.data; };
    const backup = setInterval(() => {
      if (es.readyState === EventSource.OPEN) return;
      router.refresh();
      if (Date.now() - heard > 15_000 || !navigator.onLine) setOnline(false);
    }, 10_000);
    const off = () => setOnline(false);
    const on = () => router.refresh();
    window.addEventListener('offline', off);
    window.addEventListener('online', on);
    return () => { es.close(); clearInterval(backup); window.removeEventListener('offline', off); window.removeEventListener('online', on); };
  }, [url, router]);
  return online ? null : <p role="alert" className="bg-alert px-4 py-3 text-center font-bold text-white">{offlineText}</p>;
}
