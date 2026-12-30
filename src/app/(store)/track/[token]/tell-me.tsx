'use client';
import { useEffect, useRef, useState, useTransition } from 'react';
import { askPhone } from '@/lib/phone-alerts';
import { watchOrder } from '../../actions';

/** Two short notes, made by the phone itself. */
function chime(a: AudioContext) {
  [[880, 0], [1175, 0.22], [880, 0.7], [1175, 0.92]].forEach(([hz, at]) => {
    const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + at!;
    o.frequency.value = hz!;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(g).connect(a.destination);
    o.start(t); o.stop(t + 0.22);
  });
}

/**
 * "Tell me when it's ready". Where the phone allows it, an alert comes even with the page closed.
 * Everywhere else, such as an iPhone's browser, the open page plays a sound. Free either way.
 */
export function TellMe({ token, publicKey, status, delivery }: { token: string; publicKey: string; status: string; delivery: boolean }) {
  const [how, setHow] = useState<'' | 'alert' | 'sound'>('');
  const [busy, start] = useTransition();
  const audio = useRef<AudioContext | null>(null);
  const was = useRef(status);
  const moment = delivery ? 'ON_THE_ROAD' : 'READY';
  const waiting = ['RECEIVED', 'ACCEPTED', ...(delivery ? ['READY'] : [])].includes(status);
  const store = `alert:${token}`;
  useEffect(() => { try { if (localStorage.getItem(store)) setHow('alert'); } catch { /* the button simply shows again */ } }, [store]);
  useEffect(() => {
    if (status !== was.current && how && (status === moment || status === 'DECLINED')) { if (audio.current) chime(audio.current); navigator.vibrate?.([200, 100, 200]); }
    was.current = status;
  }, [status, how, moment]);
  if (!waiting) return null;
  const ask = () => {
    // A phone only lets a page make sound later if it was switched on by a tap.
    try { audio.current = new AudioContext(); void audio.current.resume(); } catch { /* vibration and the page itself still work */ }
    start(async () => {
      try {
        const phone = await askPhone(publicKey);
        if (phone && (await watchOrder(token, phone)).ok) { try { localStorage.setItem(store, '1'); } catch { /* fine for this visit */ } setHow('alert'); return; }
      } catch { /* falls back to sound */ }
      setHow('sound');
    });
  };
  return (
    <div className="rounded-[18px] bg-soft p-4 text-ink">
      {how ? <p role="status" className="text-lg font-semibold">{how === 'alert' ? `We will alert this phone when your order is ${delivery ? 'on its way' : 'ready'}, even if you close this page.` : `Keep this page open. It will play a sound when your order is ${delivery ? 'on its way' : 'ready'}.`}</p>
        : <button type="button" disabled={busy} onClick={ask} className="btn btn-main w-full text-lg">{busy ? 'One moment' : delivery ? 'Tell me when it is on its way' : 'Tell me when it is ready'}</button>}
    </div>
  );
}
