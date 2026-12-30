'use client';
import { useEffect, useId, useRef, useState } from 'react';

/** A password box with a button to check what was typed. It hides again when the form is sent, so browsers still see a password. */
export function PasswordField({ label = 'Password', name = 'password', hint, ...p }: { label?: string; name?: string; hint?: string } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  const [shown, setShown] = useState(false);
  const id = useId();
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const form = box.current?.form, hide = () => setShown(false);
    form?.addEventListener('submit', hide);
    return () => form?.removeEventListener('submit', hide);
  }, []);
  return (
    <div className="label">
      <label htmlFor={id}>{label}</label>
      <span className="relative block">
        <input ref={box} id={id} name={name} type={shown ? 'text' : 'password'} required autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-describedby={hint ? `${id}-hint` : undefined} className="field pr-24" {...p} />
        <button type="button" onClick={() => setShown(!shown)} className="absolute inset-y-0 right-0 flex min-w-20 items-center justify-center gap-1.5 rounded-ui px-3 text-base font-bold text-ink">
          <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className="size-5 shrink-0"><path d={`M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z${shown ? 'M4 4l16 16' : ''}`} /></svg>
          {shown ? 'Hide' : 'Show'}<span className="sr-only"> password</span>
        </button>
      </span>
      {hint && <span id={`${id}-hint`} className="font-normal text-muted">{hint}</span>}
    </div>
  );
}
