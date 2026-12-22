/** Holografski globus: pravi obrisi kopnega in pravi rob med dnevom in nočjo. Dotik izbere kraj. */
import { useEffect, useRef, useState } from 'react';
import { geoCircle, geoGraticule10, geoOrthographic, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import land from 'world-atlas/land-110m.json';
import type { Place } from '../lib/types';
const LAND = feature(land as any, (land as any).objects.land) as any, GRID = geoGraticule10();
export function subsolar(d = new Date()): [number, number] {
  const day = (Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5, B = (2 * Math.PI * (day - 81)) / 364;
  const eq = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B), min = d.getUTCHours() * 60 + d.getUTCMinutes() + eq;
  return [((180 - min / 4 + 540) % 360) - 180, 23.44 * Math.sin(B)];
}
export function Globe({ place, places, onPick, moving }: { place: Place; places: Place[]; onPick: (lat: number, lon: number) => void; moving: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null), rot = useRef<[number, number]>([-place.lon, -place.lat]), cb = useRef(onPick), [S, setS] = useState(0); cb.current = onPick;
  // Velikost je znana šele, ko se okno odpre.
  useEffect(() => { const ro = new ResizeObserver(([e]) => setS(Math.round(e.contentRect.width))); ro.observe(ref.current!); return () => ro.disconnect(); }, []);
  useEffect(() => {
    if (S < 40) return;
    const cv = ref.current!, g = cv.getContext('2d')!, dpr = Math.min(2, devicePixelRatio || 1); cv.width = cv.height = S * dpr;
    const R = S / 2 - 10, proj = geoOrthographic().translate([S / 2, S / 2]).scale(R), path = geoPath(proj, g), sun = subsolar(), night = geoCircle().center([sun[0] + 180, -sun[1]]).radius(90)();
    const goal: [number, number] = [-place.lon, -place.lat]; let raf = 0, drag: { x: number; y: number; r: [number, number]; moved: boolean } | null = null, free = false, last = 0, pulse = 0;
    const draw = () => {
      proj.rotate([rot.current[0], rot.current[1]]); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, S, S);
      const q = g.createRadialGradient(S * .4, S * .35, R * .1, S / 2, S / 2, R); q.addColorStop(0, 'rgba(24,66,110,.55)'); q.addColorStop(1, 'rgba(6,16,30,.85)');
      g.fillStyle = q; g.beginPath(); path({ type: 'Sphere' } as any); g.fill();
      g.strokeStyle = 'rgba(80,150,210,.16)'; g.lineWidth = .7; g.beginPath(); path(GRID); g.stroke();
      g.fillStyle = 'rgba(47,140,220,.30)'; g.strokeStyle = 'rgba(111,227,245,.75)'; g.lineWidth = .8; g.beginPath(); path(LAND); g.fill(); g.stroke();
      g.fillStyle = 'rgba(2,5,12,.52)'; g.beginPath(); path(night as any); g.fill();
      g.strokeStyle = 'rgba(111,227,245,.55)'; g.lineWidth = 1; g.beginPath(); path({ type: 'Sphere' } as any); g.stroke();
      for (const p of [...places, place]) { const me = p === place; g.beginPath(); path(geoCircle().center([p.lon, p.lat]).radius(me ? .9 : .6)() as any); g.fillStyle = me ? '#ff9a4a' : '#d9f6fb'; g.fill(); if (me) { g.beginPath(); path(geoCircle().center([p.lon, p.lat]).radius(2 + pulse * 5)() as any); g.strokeStyle = `rgba(255,154,74,${.8 - pulse * .8})`; g.stroke(); } }
    };
    const near = () => { const d0 = (((goal[0] - rot.current[0] + 540) % 360) + 360) % 360 - 180, d1 = goal[1] - rot.current[1]; return [d0, d1]; };
    const loop = (t: number) => { raf = requestAnimationFrame(loop); if (t - last < 33 || document.hidden) return; last = t; pulse = (t / 2200) % 1; if (!drag && !free) { const [a, b] = near(); rot.current = [rot.current[0] + a * .12, rot.current[1] + b * .12]; } draw(); };
    if (moving) raf = requestAnimationFrame(loop); else { rot.current = goal; pulse = .4; draw(); }
    const xy = (e: PointerEvent) => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) * S / b.width, (e.clientY - b.top) * S / b.height] as [number, number]; };
    const down = (e: PointerEvent) => { cv.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY, r: [...rot.current], moved: false }; };
    const move = (e: PointerEvent) => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.hypot(dx, dy) > 5) { drag.moved = true; free = true; } rot.current = [drag.r[0] + dx * 55 / R, Math.max(-85, Math.min(85, drag.r[1] - dy * 55 / R))]; if (!moving) draw(); };
    const up = (e: PointerEvent) => { const d = drag; drag = null; if (!d || d.moved) return; const p = xy(e); if (Math.hypot(p[0] - S / 2, p[1] - S / 2) > R) return; const ll = proj.invert!(p); if (ll) cb.current(ll[1], ll[0]); };
    cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up);
    return () => { cancelAnimationFrame(raf); cv.removeEventListener('pointerdown', down); cv.removeEventListener('pointermove', move); cv.removeEventListener('pointerup', up); };
  }, [place, places, moving, S]);
  return <canvas ref={ref} className="globe" role="img" aria-label="Globus z izbrano lokacijo. Dotaknite se točke, da jo izberete; kraj lahko poiščete tudi z iskalnikom." />;
}
