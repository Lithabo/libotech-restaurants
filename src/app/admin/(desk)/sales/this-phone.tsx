'use client';
import { useEffect, useState, useTransition } from 'react';
import { askPhone, canAlert, isIphone, thisPhone } from '@/lib/phone-alerts';
import { unwatchSummary, watchSummary } from '../../summary-actions';

/** Switches the daily summary on or off for the phone or computer the owner is holding. */
export function ThisPhone({ publicKey, known }: { publicKey: string; known: string[] }) {
  const [here, setHere] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [busy, start] = useTransition();
  useEffect(() => { void thisPhone().then(setHere).catch(() => {}); }, []);
  const on = !!here && known.includes(here);
  const tap = () => start(async () => {
    setNote('');
    if (on) { setNote((await unwatchSummary(here)).error ?? ''); return; }
    if (!canAlert()) return setNote(isIphone() ? 'On an iPhone, first tap Share, then Add to Home Screen. Open it from there and tap this again.' : 'This browser cannot get alerts. Try Chrome on your phone.');
    try {
      const phone = await askPhone(publicKey);
      if (!phone) return setNote('Alerts are blocked for this site. Allow notifications in your browser settings and tap again.');
      const r = await watchSummary(phone);
      if (r.error) setNote(r.error); else setHere(phone.endpoint);
    } catch { setNote('This phone did not answer. Check your connection and tap again.'); }
  });
  return (
    <div className="flex flex-col items-start gap-2">
      <button type="button" role="switch" aria-checked={on} aria-label="Show the summary on this phone" disabled={busy} onClick={tap} className="btn btn-line"><span aria-hidden className={`switch ${on ? 'bg-action' : 'bg-alert'}`} data-on={on} />{on ? 'Alerts on this phone are on' : 'Alerts on this phone are off'}</button>
      <p role="status" className="font-semibold">{note}</p>
    </div>
  );
}
