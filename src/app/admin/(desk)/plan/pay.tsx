'use client';
import { useState } from 'react';
import type { Result } from '@/lib/form';

export function PayButton({ act, children }: { act: () => Promise<Result & { url?: string }>; children: React.ReactNode }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  // The button stays busy while the payment page opens, so a second tap cannot start a second payment.
  const pay = async () => {
    setBusy(true); setError('');
    const r = await act().catch(() => ({ error: 'The payment page did not open. Check your internet and try again.', url: undefined }));
    if (r.url) location.assign(r.url); else { setError(r.error ?? 'Please try again.'); setBusy(false); }
  };
  return <div className="flex flex-col gap-3"><button disabled={busy} onClick={pay} className="btn btn-main min-h-14 px-8 text-lg">{busy ? 'One moment' : children}</button>{error && <p role="alert" className="font-bold text-alert">{error}</p>}</div>;
}
