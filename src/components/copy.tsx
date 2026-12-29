'use client';
import { useState } from 'react';

/** A long address with a button that copies it. */
export function CopyLine({ text, label }: { text: string; label: string }) {
  const [say, setSay] = useState('');
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-[18px] bg-soft p-3 pl-4">
      <code className="min-w-0 flex-[1_1_220px] break-all select-all">{text}</code>
      <button type="button" aria-label={label} className="btn btn-line" onClick={async () => { try { await navigator.clipboard.writeText(text); setSay('Copied'); } catch { setSay('Copying is blocked here. Press and hold the address instead.'); } }}>Copy</button>
      {say && <p role="status" className="w-full font-bold">{say}</p>}
    </div>
  );
}
