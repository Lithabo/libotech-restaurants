import { changed, s } from '../store';
export type Result = { ok?: string; error?: string };
const next = { RECEIVED: 'ACCEPTED', ACCEPTED: 'READY', ON_THE_ROAD: 'COMPLETED' } as const;
const track = (id: string, to: string) => { if (s.placed?.id === id) s.placed = { ...s.placed, status: to as 'READY', times: { ...s.placed.times, [to]: clock() } }; };
const clock = () => new Date().toTimeString().slice(0, 5);
export async function moveOrder(id: string, from: string, _by?: string) { s.orders = s.orders.flatMap((o) => { if (o.id !== id) return o; const to = from === 'READY' ? (o.type === 'DELIVERY' ? 'ON_THE_ROAD' : 'COMPLETED') : next[from as 'RECEIVED']; track(id, to); return to === 'COMPLETED' ? [] : { ...o, status: to }; }); changed(); return {}; }
export async function decline(id: string, _r: string) { track(id, 'DECLINED'); s.orders = s.orders.filter((o) => o.id !== id); changed(); return {}; }
export async function retryRefund(_: string) { return {}; }
export async function setPaused(on: boolean) { s.paused = on; changed(); return {}; }
export async function saveMeal() { return {}; }
export async function setStaff(id: string, active: boolean) { s.people = s.people.map((p) => (p.id === id ? { ...p, active } : p)); changed(); return {}; }
