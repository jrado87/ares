import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { mesh } from 'topojson-client';
import bordersUrl from 'world-atlas/countries-10m.json?url';
import type { View } from '../lib/types';
import { CITIES } from '../lib/cities';
import { NX, NY, RAMPS, color, fetchField, fetchRadar, merc, sample, unmerc, type Field, type Radar } from '../lib/mapdata';
import { dayName, deg, fmt, kmh, mm } from '../lib/text';
import { localIso } from '../lib/weather';
import { Icon } from '../ui/icons';

type Layer = 'temp' | 'wind' | 'mm' | 'cloud' | 'radar';
const LAYERS: [Layer, string][] = [['temp', 'Temperatura'], ['wind', 'Veter'], ['mm', 'Padavine'], ['cloud', 'Oblačnost'], ['radar', 'Radar']];
type Seg = { b: [number, number, number, number]; p: Float32Array };
let segs: Promise<Seg[]> | null = null;
const loadSegs = () => (segs ??= fetch(bordersUrl).then((r) => r.json()).then((w) => {
  const out: Seg[] = [];
  for (const l of mesh(w, w.objects.countries).coordinates) for (let i = 0; i < l.length - 1; i += 60) {
    const c = l.slice(i, i + 61), p = new Float32Array(c.length * 2), b: Seg['b'] = [9, 9, -9, -9];
    c.forEach(([lon, lat], k) => { const [x, y] = merc(lat, lon); p[k * 2] = x; p[k * 2 + 1] = y; b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); });
    out.push({ b, p });
  }
  return out;
}).catch((e) => { segs = null; throw e; }));

export default function MapView({ v, fx }: { v: View; fx: 'full' | 'calm' | 'off' }) {
  const cv = useRef<HTMLCanvasElement>(null), [layer, setLayer] = useState<Layer>('mm'), [ti, setTi] = useState(0), [play, setPlay] = useState(false);
  const [cam, setCam] = useState(() => { const [x, y] = merc(v.place.lat, v.place.lon); return { x, y, z: 6.6 }; });
  const [size, setSize] = useState({ w: 0, h: 0 }), [field, setField] = useState<Field | null>(null), [radar, setRadar] = useState<Radar | null>(null), [err, setErr] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const [land, setLand] = useState<Seg[]>([]), [probe, setProbe] = useState<{ x: number; y: number } | null>(null), tiles = useRef(new Map<string, HTMLImageElement>()), [tick, bump] = useState(0), [retry, setRetry] = useState(0);
  const scale = 256 * 2 ** cam.z, isRadar = layer === 'radar';
  useEffect(() => { const [x, y] = merc(v.place.lat, v.place.lon); setCam((c) => ({ ...c, x, y })); setProbe(null); }, [v.place.id]);
  useEffect(() => { loadSegs().then(setLand).catch(() => {}); const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height })); ro.observe(cv.current!); return () => ro.disconnect(); }, []);

  useEffect(() => {
    if (!size.w || isRadar) return;
    const f = field, W = size.w / scale, H = size.h / scale;
    if (f && cam.x - W / 2 >= f.x0 && cam.x + W / 2 <= f.x1 && cam.y - H / 2 >= f.y0 && cam.y + H / 2 <= f.y1 && f.x1 - f.x0 < W * 2.6) return;
    const t = setTimeout(() => { setBusy(true); setErr(null); fetchField(cam.x, cam.y, W, H).then((x) => { setField(x); setTi((i) => Math.min(i, x.times.length - 1)); }).catch(() => setErr('Vremenski model za zemljevid ni dosegljiv.')).finally(() => setBusy(false)); }, field ? 800 : 0);
    return () => clearTimeout(t);
  }, [cam, size.w, size.h, isRadar, retry]);
  useEffect(() => {
    if (!isRadar) return; let on = true;
    const get = () => { setBusy(true); setErr(null); fetchRadar().then((r) => { if (on) { setRadar(r); setTi(r.frames.length - 1); } }).catch(() => on && (setRadar(null), setErr('Radar RainViewer ni dosegljiv. Nadomestne slike ne prikazujem.'))).finally(() => on && setBusy(false)); };
    get(); const t = setInterval(get, 5 * 60000); return () => { on = false; clearInterval(t); };
  }, [isRadar, retry]);
  const count = isRadar ? radar?.frames.length ?? 0 : field?.times.length ?? 0;
  useEffect(() => { if (!play || !count) return; const t = setInterval(() => !document.hidden && setTi((i) => (i + 1) % count), isRadar ? 550 : 700); return () => clearInterval(t); }, [play, count, isRadar]);
  const change = (l: Layer) => { setLayer(l); setErr(null); setPlay(false); if ((l === 'radar') !== isRadar) setTi(l === 'radar' && radar ? radar.frames.length - 1 : 0); };

  const base = useMemo(() => document.createElement('canvas'), []);
  const toPx = useCallback((x: number, y: number): [number, number] => [(x - cam.x) * scale + size.w / 2, (y - cam.y) * scale + size.h / 2], [cam, scale, size]);
  useEffect(() => {
    if (!size.w) return; const dpr = Math.min(2, devicePixelRatio || 1); base.width = size.w * dpr; base.height = size.h * dpr; const g = base.getContext('2d')!; g.scale(dpr, dpr);
    const W = size.w / scale / 2, H = size.h / scale / 2, stepDeg = cam.z > 6.5 ? 1 : cam.z > 5 ? 2 : 5, [la0, lo0] = unmerc(cam.x - W, cam.y + H), [la1] = unmerc(cam.x, cam.y - H), span = (W * 2) * 360;
    g.strokeStyle = 'rgba(90,150,200,.13)'; g.lineWidth = 1; g.beginPath();
    for (let a = Math.ceil(la0 / stepDeg) * stepDeg; a < la1; a += stepDeg) { const y = toPx(0, merc(a, 0)[1])[1]; g.moveTo(0, y); g.lineTo(size.w, y); }
    for (let o = Math.ceil(lo0 / stepDeg) * stepDeg; o < lo0 + span; o += stepDeg) { const x = toPx(merc(0, o)[0], 0)[0]; g.moveTo(x, 0); g.lineTo(x, size.h); } g.stroke();
    g.beginPath(); for (const s of land) { if (s.b[2] < cam.x - W || s.b[0] > cam.x + W || s.b[3] < cam.y - H || s.b[1] > cam.y + H) continue; for (let i = 0; i < s.p.length; i += 2) { const [x, y] = toPx(s.p[i], s.p[i + 1]); i ? g.lineTo(x, y) : g.moveTo(x, y); } }
    g.strokeStyle = 'rgba(111,227,245,.16)'; g.lineWidth = 4; g.stroke(); g.strokeStyle = 'rgba(150,235,250,.85)'; g.lineWidth = 1; g.stroke();
  }, [cam, size, land, toPx, base, scale]);

  // Barvna plast v nizki ločljivosti, raztegnjena z glajenjem.
  const raster = useMemo(() => {
    if (!field || !size.w || isRadar) return null; const q = 8, w = Math.ceil(size.w / q), h = Math.ceil(size.h / q), c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d')!, im = g.createImageData(w, h), i = Math.min(ti, field.times.length - 1), k = layer as 'temp' | 'mm' | 'cloud' | 'wind';
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = cam.x + ((x + .5) * q - size.w / 2) / scale, Y = cam.y + ((y + .5) * q - size.h / 2) / scale; if (X < field.x0 || X > field.x1 || Y < field.y0 || Y > field.y1) continue;
      const val = k === 'wind' ? Math.hypot(sample(field, field.u[i], X, Y), sample(field, field.v[i], X, Y)) : sample(field, field[k][i], X, Y), [r, gg, b, a] = color(k, val), o = (y * w + x) * 4; im.data[o] = r; im.data[o + 1] = gg; im.data[o + 2] = b; im.data[o + 3] = a * 235; }
    g.putImageData(im, 0, 0); return c;
  }, [field, layer, ti, cam, size, isRadar, scale]);

  const live = useRef({ field, ti, cam, scale }); live.current = { field, ti, cam, scale };
  useEffect(() => {
    const c = cv.current!; if (!size.w) return; const dpr = Math.min(2, devicePixelRatio || 1); c.width = size.w * dpr; c.height = size.h * dpr; const g = c.getContext('2d')!; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    let raf = 0, last = 0; const parts = Array.from({ length: Math.round((size.w * size.h) / 1500) }, () => ({ x: Math.random() * size.w, y: Math.random() * size.h, a: Math.random() * 50 }));
    const trail = document.createElement('canvas'); trail.width = size.w; trail.height = size.h; const tg = trail.getContext('2d')!;
    const paint = () => {
      g.clearRect(0, 0, size.w, size.h);
      if (raster) { g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(raster, 0, 0, raster.width * 8, raster.height * 8); }
      if (isRadar && radar) { const f = radar.frames[Math.min(ti, radar.frames.length - 1)], z = Math.min(7, Math.max(1, Math.round(cam.z))), n = 2 ** z, s = scale / n;
        for (let x = Math.floor((cam.x - size.w / 2 / scale) * n); x <= Math.floor((cam.x + size.w / 2 / scale) * n); x++) for (let y = Math.max(0, Math.floor((cam.y - size.h / 2 / scale) * n)); y <= Math.min(n - 1, Math.floor((cam.y + size.h / 2 / scale) * n)); y++) {
          const u = `${radar.host}${f.path}/256/${z}/${((x % n) + n) % n}/${y}/2/1_1.png`; let im = tiles.current.get(u); if (!im) { im = new Image(); im.onload = () => bump((q) => q + 1); im.src = u; tiles.current.set(u, im); if (tiles.current.size > 400) tiles.current.delete(tiles.current.keys().next().value!); }
          if (im.complete && im.naturalWidth) { const [px, py] = toPx(x / n, y / n); g.globalAlpha = .85; g.drawImage(im, px, py, s + .5, s + .5); g.globalAlpha = 1; } } }
      if (layer === 'wind') g.drawImage(trail, 0, 0);
      g.drawImage(base, 0, 0, size.w, size.h);
      g.font = '500 12px "Saira Variable", sans-serif'; g.textBaseline = 'middle'; const used: [number, number][] = [];
      const [mx, my] = toPx(...merc(v.place.lat, v.place.lon)); used.push([mx, my]);
      for (const p of [...CITIES].sort((a, b) => a.rank - b.rank)) { if (p.rank > (cam.z > 6.2 ? 3 : cam.z > 5 ? 2 : 1)) continue; const [x, y] = toPx(...merc(p.lat, p.lon)); if (x < 0 || y < 0 || x > size.w - 20 || y > size.h || used.some((o) => Math.abs(o[0] - x) < 74 && Math.abs(o[1] - y) < 20)) continue; used.push([x, y]);
        g.fillStyle = '#d9f6fb'; g.fillRect(x - 1.5, y - 1.5, 3, 3); g.strokeStyle = 'rgba(4,8,14,.85)'; g.lineWidth = 3; g.strokeText(p.name, x + 7, y); g.fillStyle = 'rgba(217,240,248,.9)'; g.fillText(p.name, x + 7, y); }
      g.strokeStyle = '#ff9a4a'; g.lineWidth = 1.5; g.beginPath(); g.arc(mx, my, 8, 0, 7); g.moveTo(mx, my - 14); g.lineTo(mx, my - 8); g.moveTo(mx, my + 8); g.lineTo(mx, my + 14); g.stroke(); g.strokeStyle = 'rgba(4,8,14,.85)'; g.lineWidth = 3; g.strokeText(v.place.name, mx + 13, my); g.fillStyle = '#ffd1ac'; g.fillText(v.place.name, mx + 13, my);
      if (probe) { const [x, y] = toPx(probe.x, probe.y); g.strokeStyle = '#fff'; g.lineWidth = 1; g.beginPath(); g.moveTo(x - 9, y); g.lineTo(x + 9, y); g.moveTo(x, y - 9); g.lineTo(x, y + 9); g.stroke(); }
    };
    const blow = (steps: number) => { const { field: f, ti: i0, cam: q, scale: s } = live.current; if (!f) return; const i = Math.min(i0, f.times.length - 1);
      for (let n = 0; n < steps; n++) { tg.globalCompositeOperation = 'destination-in'; tg.fillStyle = 'rgba(0,0,0,.93)'; tg.fillRect(0, 0, size.w, size.h); tg.globalCompositeOperation = 'source-over'; tg.strokeStyle = 'rgba(215,248,255,.6)'; tg.lineWidth = 1; tg.beginPath();
        for (const p of parts) { const X = q.x + (p.x - size.w / 2) / s, Y = q.y + (p.y - size.h / 2) / s, u = sample(f, f.u[i], X, Y) * .045, w = sample(f, f.v[i], X, Y) * .045; tg.moveTo(p.x, p.y); p.x += u; p.y += w; tg.lineTo(p.x, p.y); if (--p.a < 0 || p.x < 0 || p.y < 0 || p.x > size.w || p.y > size.h || !Number.isFinite(p.x)) { p.x = Math.random() * size.w; p.y = Math.random() * size.h; p.a = 30 + Math.random() * 60; } } tg.stroke(); } };
    if (layer === 'wind' && field) { if (fx === 'full' && !matchMedia('(prefers-reduced-motion: reduce)').matches) { const loop = (t: number) => { raf = requestAnimationFrame(loop); if (t - last < 33 || document.hidden) return; last = t; blow(1); paint(); }; blow(10); paint(); raf = requestAnimationFrame(loop); } else { blow(40); paint(); } } else paint();
    return () => cancelAnimationFrame(raf);
  }, [raster, base, size, land, layer, radar, ti, tick, cam, probe, v.place, isRadar, toPx, scale, fx, field]);

  const ptrs = useRef(new Map<number, [number, number]>()), moved = useRef(false), pinch = useRef(0);
  const zoom = (d: number) => setCam((c) => ({ ...c, z: Math.max(3.5, Math.min(8.5, c.z + d)) }));
  const down = (e: React.PointerEvent) => { cv.current!.setPointerCapture(e.pointerId); ptrs.current.set(e.pointerId, [e.clientX, e.clientY]); moved.current = false; pinch.current = 0; };
  const move = (e: React.PointerEvent) => { const p = ptrs.current.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; if (!moved.current && Math.hypot(dx, dy) < 5) return; moved.current = true; ptrs.current.set(e.pointerId, [e.clientX, e.clientY]); const all = [...ptrs.current.values()];
    if (all.length === 2) { const d = Math.hypot(all[0][0] - all[1][0], all[0][1] - all[1][1]); if (pinch.current) zoom(Math.log2(d / pinch.current)); pinch.current = d; } else setCam((c) => ({ ...c, x: c.x - dx / scale, y: Math.max(.05, Math.min(.95, c.y - dy / scale)) })); };
  const up = (e: React.PointerEvent) => { ptrs.current.delete(e.pointerId); if (!moved.current) { const b = cv.current!.getBoundingClientRect(); setProbe({ x: cam.x + (e.clientX - b.left - size.w / 2) / scale, y: cam.y + (e.clientY - b.top - size.h / 2) / scale }); } };
  const iso = isRadar ? (radar ? localIso(radar.frames[Math.min(ti, radar.frames.length - 1)].time * 1000, v.offset) : '') : field ? localIso(Date.parse(field.times[Math.min(ti, field.times.length - 1)] + 'Z'), v.offset) : '';
  const at = !isRadar && field && (probe ?? { x: merc(v.place.lat, v.place.lon)[0], y: merc(v.place.lat, v.place.lon)[1] }), i = Math.min(ti, (field?.times.length ?? 1) - 1);
  const inside = at && field && at.x >= field.x0 && at.x <= field.x1 && at.y >= field.y0 && at.y <= field.y1;
  return (
    <section className="mapview">
      <div className="seg" role="group" aria-label="Plast zemljevida">{LAYERS.map(([k, n]) => <button key={k} aria-pressed={layer === k} onClick={() => change(k)}>{n}</button>)}</div>
      <div className="mapbox">
        <canvas ref={cv} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={(e) => ptrs.current.delete(e.pointerId)} onWheel={(e) => zoom(-e.deltaY / 500)} role="img" aria-label={`Zemljevid, plast ${LAYERS.find((l) => l[0] === layer)![1].toLowerCase()}, okolica kraja ${v.place.name}`} />
        <div className={`maptag${isRadar ? ' obs' : ''}`}><b>{isRadar ? 'Radar: izmerjeno' : 'Napovedna vizualizacija'}</b><span>{isRadar ? 'sestavljena slika, zamik nekaj minut' : 'vremenski model, ni radar'}</span></div>
        <div className="mapzoom"><button aria-label="Približaj" onClick={() => zoom(.6)}><Icon n="plus" /></button><button aria-label="Oddalji" onClick={() => zoom(-.6)}><Icon n="minus" /></button><button aria-label="Nazaj na izbrani kraj" onClick={() => { const [x, y] = merc(v.place.lat, v.place.lon); setCam({ x, y, z: 6.6 }); setProbe(null); }}><Icon n="pin" /></button></div>
        {(busy || err) && <div className="mapmsg" role="status">{err ? <>{err} <button className="link" onClick={() => setRetry((n) => n + 1)}>Poskusi znova</button></> : 'Pridobivam podatke …'}</div>}
      </div>
      <div className="maptime"><button className="round" aria-label={play ? 'Ustavi' : 'Predvajaj'} disabled={!count} onClick={() => setPlay(!play)}><Icon n={play ? 'pause' : 'play'} /></button>
        <input type="range" min={0} max={Math.max(0, count - 1)} value={Math.min(ti, Math.max(0, count - 1))} disabled={!count} onChange={(e) => { setPlay(false); setTi(+e.target.value); }} aria-label="Čas" aria-valuetext={iso} /><time>{iso ? `${dayName(iso, v.now)} ${+iso.slice(11, 13)}.${iso.slice(14, 16)}` : '–'}</time></div>
      {!isRadar && <><div className="ramp"><div style={{ background: `linear-gradient(90deg,${RAMPS[layer].stops.map(([x, r, g, b, a], _, s) => `rgba(${r},${g},${b},${Math.max(.08, a)}) ${((x - s[0][0]) / (s[s.length - 1][0] - s[0][0])) * 100}%`)})` }} />
        <p>{RAMPS[layer].ticks.map((t) => { const s = RAMPS[layer].stops; return <span key={t} style={{ left: `${((t - s[0][0]) / (s[s.length - 1][0] - s[0][0])) * 100}%` }}>{fmt(t, t % 1 ? 1 : 0)}</span>; })}<em>{RAMPS[layer].unit}</em></p></div>
        {inside && <p className="probe"><b>{probe ? 'Izbrana točka' : v.place.name}</b> {deg(sample(field, field.temp[i], at.x, at.y))}, padavine {mm(Math.max(0, sample(field, field.mm[i], at.x, at.y)))}/h, veter {kmh(Math.hypot(sample(field, field.u[i], at.x, at.y), sample(field, field.v[i], at.x, at.y)))}, oblačnost {fmt(sample(field, field.cloud[i], at.x, at.y))} %</p>}</>}
      <p className="note">{isRadar ? <>Zadnji dve uri radarskih meritev. Podatki: <a href="https://www.rainviewer.com/" target="_blank" rel="noreferrer">RainViewer</a>. Prazna območja lahko pomenijo tudi, da tam ni radarske pokritosti.</> : <>Vrednosti so interpolirane iz {NX * NY} točk modela (Open-Meteo) in niso meritve postaj. Dotaknite se zemljevida za odčitek.</>} Meje: Natural Earth.</p>
    </section>
  );
}
