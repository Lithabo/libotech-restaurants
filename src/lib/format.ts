export function rand(cents: number): string {
  const sign = cents < 0 ? '−' : '';
  const abs = Math.abs(cents);
  const whole = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
  return abs % 100 ? `${sign}R${whole}.${String(abs % 100).padStart(2, '0')}` : `${sign}R${whole}`;
}

/** "R45", "45,50" or "45.5" to cents. Returns null when it is not a price. */
export function parseRand(input: string): number | null {
  const clean = input.replace(/[R\s\u00a0]/gi, '').replace(',', '.');
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(clean)) return null;
  return Math.round(Number(clean) * 100);
}

const zone = { timeZone: 'Africa/Johannesburg' } as const;
export const clock = (d: Date) => new Intl.DateTimeFormat('en-ZA', { ...zone, hour: '2-digit', minute: '2-digit', hour12: false }).format(d);
export const dayAndTime = (d: Date) =>
  `${new Intl.DateTimeFormat('en-ZA', { ...zone, weekday: 'short', day: 'numeric', month: 'short' }).format(d)}, ${clock(d)}`;
export const longDate = (d: Date) => new Intl.DateTimeFormat('en-ZA', { ...zone, day: 'numeric', month: 'long', year: 'numeric' }).format(d);
/** "2027-01-16" as "16 January 2027". */
export const dayName = (date: string) => longDate(new Date(`${date}T12:00:00+02:00`));
export const orderNo = (n: number) => String(n).padStart(4, '0');
