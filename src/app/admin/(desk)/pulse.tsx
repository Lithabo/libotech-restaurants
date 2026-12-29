'use client';
import { useState } from 'react';
import { rand } from '@/lib/format';
import { hhmm } from '@/lib/hours';

type Point = { m: number; last: number; today: number | null };
const whole = (c: number) => rand(Math.round(c / 100) * 100);

/** Today's takings climbing through the day, with the same day last week behind it. */
export function Pulse({ points, open, close, now, today, day }: { points: Point[]; open: number; close: number; now: number; today: number; day: string }) {
  const [hi, setHi] = useState<number | null>(null);
  const top = Math.max(...points.map((p) => Math.max(p.last, p.today ?? 0)), today, 10000) * 1.08;
  const x = (m: number) => ((m - open) / (close - open)) * 1000, y = (c: number) => 200 - (c / top) * 200;
  const mine = [...points.filter((p) => p.today !== null).map((p) => [x(p.m), y(p.today!)]), [x(Math.min(now, close)), y(today)]];
  const line = (ps: number[][]) => ps.map(([a, b], i) => `${i ? 'L' : 'M'}${a!.toFixed(1)} ${b!.toFixed(1)}`).join('');
  const at = hi === null ? null : points[hi]!;
  const every = Math.ceil((close - open) / 300) * 60, ticks = Array.from({ length: Math.floor((close - open) / every) + 1 }, (_, i) => open + i * every);
  return (
    <figure className="flex flex-1 flex-col">
      <figcaption className="flex min-h-7 flex-wrap items-center gap-x-6 gap-y-1 text-[15px] font-medium text-white/85">
        {at ? <span className="tab-nums">{hhmm(at.m)}: {at.today === null ? '' : `${whole(at.today)} today, `}{whole(at.last)} last {day}</span>
          : <><span className="flex items-center gap-2"><i className="h-[3px] w-5 rounded-full bg-accent" />Today</span><span className="flex items-center gap-2"><i className="w-5 border-t-2 border-dashed border-white/70" />Last {day}</span></>}
      </figcaption>
      <div className="relative mt-2 min-h-40 flex-1" onPointerLeave={() => setHi(null)} onPointerMove={(e) => { const b = e.currentTarget.getBoundingClientRect(); setHi(Math.max(0, Math.min(points.length - 1, Math.round(((e.clientX - b.left) / b.width) * (points.length - 1))))); }}>
        <svg viewBox="0 0 1000 200" preserveAspectRatio="none" role="img" aria-label={`${whole(today)} taken so far today. By ${hhmm(now)} last ${day} it was ${whole(points.filter((p) => p.m <= now).at(-1)?.last ?? 0)}.`} className="absolute inset-0 size-full overflow-visible">
          <path d={`${line(mine)}L${mine.at(-1)![0]} 200L${mine[0]![0]} 200Z`} fill="var(--accent)" opacity="0.16" />
          <path d={line(points.map((p) => [x(p.m), y(p.last)]))} fill="none" stroke="#fff" strokeOpacity="0.6" strokeWidth="2" strokeDasharray="5 6" vectorEffect="non-scaling-stroke" />
          <path d={line(mine)} fill="none" stroke="var(--accent)" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          {at && <path d={`M${x(at.m)} 0V200`} stroke="#fff" strokeOpacity="0.5" vectorEffect="non-scaling-stroke" />}
        </svg>
        <span aria-hidden className="now-dot absolute size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent" style={{ left: `${mine.at(-1)![0]! / 10}%`, top: `${mine.at(-1)![1]! / 2}%` }} />
      </div>
      <div aria-hidden className="tab-nums relative mt-2 h-7 border-t border-white/20 text-sm text-white/75">{ticks.map((t, i) => <span key={t} className={`absolute top-2 ${i ? (t > close - every / 3 ? '-translate-x-full' : '-translate-x-1/2') : ''}`} style={{ left: `${((t - open) / (close - open)) * 100}%` }}>{hhmm(t)}</span>)}</div>
    </figure>
  );
}
