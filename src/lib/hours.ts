// Opening hours in South African time (UTC+2, no daylight saving).
// Times are minutes after midnight. A closing time above 1440 runs past midnight.
export type Hours = { weekday: number; opens: number; closes: number; closed: boolean };
export type Special = { date: string; opens: number; closes: number; closed: boolean };

const OFFSET = 120 * 60_000;
const DAY = 86_400_000;

export function local(at: Date) {
  const d = new Date(at.getTime() + OFFSET);
  return { date: d.toISOString().slice(0, 10), weekday: d.getUTCDay(), minutes: d.getUTCHours() * 60 + d.getUTCMinutes() };
}

/** The instant of "minutes after midnight" on a local date. */
export const instant = (date: string, minutes: number) => new Date(Date.parse(`${date}T00:00:00Z`) - OFFSET + minutes * 60_000);

export function windowOn(at: Date, hours: Hours[], special: Special[]): { date: string; opens: number; closes: number } | null {
  const { date, weekday } = local(at);
  const s = special.find((x) => x.date === date) ?? hours.find((x) => x.weekday === weekday);
  if (!s || s.closed || s.closes <= s.opens) return null;
  return { date, opens: s.opens, closes: s.closes };
}

export function openUntil(now: Date, hours: Hours[], special: Special[]): Date | null {
  for (const back of [0, 1]) {
    const w = windowOn(new Date(now.getTime() - back * DAY), hours, special);
    if (w && now >= instant(w.date, w.opens) && now < instant(w.date, w.closes)) return instant(w.date, w.closes);
  }
  return null;
}

/** Quarter-hour times a customer can pick, starting after the kitchen's prep time. */
export function slots(now: Date, hours: Hours[], special: Special[], leadMinutes: number, days = 3): Date[] {
  const first = now.getTime() + leadMinutes * 60_000;
  const step = 15 * 60_000;
  const out: Date[] = [];
  for (let i = -1; i < days; i++) {
    const w = windowOn(new Date(now.getTime() + i * DAY), hours, special);
    if (!w) continue;
    const open = instant(w.date, w.opens).getTime() + leadMinutes * 60_000;
    const close = instant(w.date, w.closes).getTime();
    for (let t = Math.ceil(open / step) * step; t <= close; t += step) if (t >= first) out.push(new Date(t));
  }
  return out;
}

export const hhmm = (m: number) => `${String(Math.floor((m % 1440) / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
