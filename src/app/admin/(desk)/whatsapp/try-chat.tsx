'use client';
import { useEffect, useRef, useState, useTransition } from 'react';
import { restartChat, tryChat } from '../../whatsapp-actions';

type Said = { me: boolean; text: string };
/** WhatsApp shows *words* in bold and web addresses as links. */
const show = (text: string) => text.split(/(\*[^*\n]+\*|https?:\/\/\S+)/).map((p, i) => /^\*.+\*$/.test(p) ? <strong key={i}>{p.slice(1, -1)}</strong> : /^https?:/.test(p) ? <a key={i} href={p} target="_blank" rel="noreferrer" className="font-bold break-all underline underline-offset-4">{p}</a> : p);

export function TryChat({ name }: { name: string }) {
  const [chat, setChat] = useState<Said[]>([]);
  const [busy, start] = useTransition();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight }); }, [chat, busy]);
  const send = (text: string) => {
    if (!text.trim() || busy) return;
    setChat((c) => [...c, { me: true, text }]);
    start(async () => {
      let say = 'We could not reach the helper. Check your connection and send it again.';
      try { say = (await tryChat(text)).say; } catch { /* the words above say so */ }
      setChat((c) => [...c, { me: false, text: say }]);
    });
  };
  return (
    <div className="flex flex-col overflow-hidden rounded-[22px] border border-line">
      <div className="flex items-center justify-between gap-3 bg-action px-4 py-2 text-white"><p className="font-bold">{name}</p><button type="button" disabled={busy} onClick={() => start(async () => { await restartChat(); setChat([]); })} className="min-h-11 font-bold underline underline-offset-4">Start again</button></div>
      <div ref={box} role="log" aria-label="Try-out chat" tabIndex={0} className="flex h-[440px] flex-col gap-3 overflow-y-auto bg-soft p-4">
        {!chat.length && <p className="m-auto max-w-xs text-center text-muted">Type like a customer would. Nothing is sent on WhatsApp.</p>}
        {chat.map((s, i) => <p key={i} className={`max-w-[85%] rounded-[16px] px-4 py-2.5 whitespace-pre-line ${s.me ? 'self-end bg-[#d5f2cf] text-[#14241c]' : 'self-start bg-white text-[#14241c]'}`}>{s.me ? s.text : show(s.text)}</p>)}
        {busy && <p className="self-start rounded-[16px] bg-white px-4 py-2.5 text-[#14241c]">Typing</p>}
      </div>
      <div className="flex flex-wrap gap-2 border-t border-line p-3 pb-0">{['Hi', '1 x2', 'order', 'done', 'status'].map((w) => <button key={w} type="button" disabled={busy} onClick={() => send(w)} className="min-h-11 rounded-full border border-line px-4 font-semibold">{w}</button>)}</div>
      <form className="flex gap-2 p-3" onSubmit={(e) => { e.preventDefault(); const f = e.currentTarget, i = f.elements.namedItem('said') as HTMLInputElement; send(i.value); i.value = ''; }}>
        <input name="said" aria-label="Your message" autoComplete="off" maxLength={500} placeholder="Message" className="field min-w-0 flex-1" /><button className="btn btn-main" disabled={busy}>Send</button>
      </form>
    </div>
  );
}
