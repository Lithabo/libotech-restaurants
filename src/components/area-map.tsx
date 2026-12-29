'use client';
import 'leaflet/dist/leaflet.css';
import type { Map as LeafletMap } from 'leaflet';
import { useEffect, useRef, useState } from 'react';

export type Pin = { id: string; name: string; note?: string; shop?: boolean; lat: number; lng: number };

/** A map of the delivery areas. It loads only when it scrolls into view. With onMove, each pin can be dragged to the right spot. */
export function AreaMap({ pins, label, onMove }: { pins: Pin[]; label: string; onMove?: (id: string, lat: number, lng: number) => Promise<{ error?: string }> }) {
  const box = useRef<HTMLDivElement>(null);
  const [said, setSaid] = useState('');
  const key = JSON.stringify(pins);
  useEffect(() => {
    let map: LeafletMap | undefined, gone = false;
    const seen = new IntersectionObserver(async ([e]) => {
      if (!e?.isIntersecting) return;
      seen.disconnect();
      const L = await import('leaflet');
      if (gone || !box.current) return;
      const list = JSON.parse(key) as Pin[];
      // One finger scrolls the page, not the map, on a phone.
      map = L.map(box.current, { scrollWheelZoom: false, dragging: !!onMove || !L.Browser.mobile });
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors' }).addTo(map);
      for (const p of list) {
        const el = document.createElement('span');
        el.className = `map-pin ${p.shop ? 'map-shop' : ''}`;
        el.append(p.name);
        if (p.note) { const b = document.createElement('b'); b.textContent = p.note; el.append(b); }
        const m = L.marker([p.lat, p.lng], { icon: L.divIcon({ html: el, className: '', iconSize: [0, 0] }), draggable: !!onMove, title: p.name, alt: p.name, zIndexOffset: p.shop ? 500 : 0 }).addTo(map);
        if (onMove) m.on('dragend', async () => { const at = m.getLatLng(); const r = await onMove(p.id, at.lat, at.lng); setSaid(r.error ?? `${p.name} moved`); });
      }
      map.fitBounds(L.latLngBounds(list.map((p) => [p.lat, p.lng] as [number, number])), { padding: [70, 60], maxZoom: 13 });
    }, { rootMargin: '300px' });
    seen.observe(box.current!);
    return () => { gone = true; seen.disconnect(); map?.remove(); };
  }, [key, onMove]);
  return <div><div ref={box} role="region" aria-label={label} className="area-map isolate z-0 h-80 overflow-hidden rounded-[22px] bg-soft lg:h-[420px]" />{onMove && <p role="status" className="min-h-6 pt-2 font-bold">{said}</p>}</div>;
}
