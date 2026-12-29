'use client';
import { useState } from 'react';
import { rand } from '@/lib/format';

type Bar = { tick: string; label: string; cents: number; orders: number };
const nice = (max: number) => { const p = 10 ** Math.floor(Math.log10(max || 1)); return [1, 1.5, 2, 3, 4, 5, 6, 8, 10].map((m) => m * p).find((x) => x >= max)!; };

export function Bars({ bars, title }: { bars: Bar[]; title: string }) {
  const peak = bars.reduce((b, x, i) => (x.cents > bars[b]!.cents ? i : b), 0);
  const [hi, setHi] = useState(peak);
  const at = bars[Math.min(hi, bars.length - 1)]!;
  const top = nice(Math.max(...bars.map((b) => b.cents), 10000));
  const whole = (c: number) => rand(Math.round(c / 100) * 100);
  const every = bars.length > 14 ? 5 : 1;
  return (
    <section className="card p-5 sm:p-7">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1"><h2 className="text-2xl font-extrabold">{title}</h2><p aria-live="polite" className="tab-nums text-lg"><strong>{whole(at.cents)}</strong>, {at.orders} {at.orders === 1 ? 'order' : 'orders'}, {at.label}</p></div>
      <div className="tab-nums mt-6 grid grid-cols-[64px_minmax(0,1fr)] text-sm text-muted">
        <div className="relative h-72">{[1, 0.5, 0].map((f) => <span key={f} className="absolute right-2 -translate-y-1/2" style={{ top: `${(1 - f) * 100}%` }}>{whole(top * f)}</span>)}</div>
        <div className="relative h-72 border-b border-ink/40">
          {[0, 50].map((y) => <div key={y} aria-hidden className="absolute inset-x-0 border-t border-line" style={{ top: `${y}%` }} />)}
          <div className="absolute inset-0 flex items-end gap-[2px]" onMouseLeave={() => setHi(peak)}>
            {bars.map((b, i) => (
              <button key={i} type="button" onMouseEnter={() => setHi(i)} onFocus={() => setHi(i)} onClick={() => setHi(i)} aria-label={`${b.label}: ${whole(b.cents)}, ${b.orders} orders`} className="flex h-full min-w-0 flex-1 items-end justify-center">
                <span className={`grow-y block w-[74%] max-w-16 rounded-t-[10px] transition-colors duration-150 ${i === hi ? 'bg-[var(--chart)]' : 'bg-[var(--chart-soft)]'}`} style={{ height: `${(b.cents / top) * 100}%`, '--i': i } as React.CSSProperties} />
              </button>
            ))}
          </div>
        </div>
        <span />
        <div className="flex gap-[2px] pt-2">{bars.map((b, i) => <span key={i} className="min-w-0 flex-1 text-center whitespace-nowrap">{(bars.length - 1 - i) % every === 0 ? b.tick : ''}</span>)}</div>
      </div>
      <details className="pt-4"><summary className="font-bold">See the numbers</summary><table className="tab-nums mt-3 w-full max-w-lg text-left"><thead><tr><th className="py-1">When</th><th className="text-right">Orders</th><th className="text-right">Revenue</th></tr></thead><tbody>{bars.map((b, i) => <tr key={i} className="border-t border-line"><td className="py-1">{b.label}</td><td className="text-right">{b.orders}</td><td className="text-right">{rand(b.cents)}</td></tr>)}</tbody></table></details>
    </section>
  );
}
