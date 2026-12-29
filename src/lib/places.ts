import 'server-only';
import { demoMode } from './tenant';

export type Spot = { lat: number; lng: number };

/** Looks up a public place name on OpenStreetMap. Null when it is not found or the service is busy: the owner can still place it by hand. */
export async function findPlace(name: string, near?: Spot | null): Promise<Spot | null> {
  if (demoMode()) return { lat: -30.1378 - (name.length % 7) / 100, lng: 30.8384 - (name.length % 5) / 100 };
  const q = new URLSearchParams({ q: name, format: 'jsonv2', limit: '1', countrycodes: 'za', ...(near ? { viewbox: [near.lng - 0.6, near.lat + 0.6, near.lng + 0.6, near.lat - 0.6].join(','), bounded: '1' } : {}) });
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/search?${q}`, { headers: { 'User-Agent': 'kitchen-ordering-website/1.0', 'Accept-Language': 'en' }, signal: AbortSignal.timeout(6000) });
    const [hit] = r.ok ? ((await r.json()) as { lat: string; lon: string }[]) : [];
    return hit ? { lat: +hit.lat, lng: +hit.lon } : null;
  } catch { return null; }
}
