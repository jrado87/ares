/** Dnevni lok: 24-urna ura s poldnevom na vrhu. Krivulja je temperatura, modri pas pod njo verjetnost padavin, svetli del oboda je dan. */
import { useRef, useState } from 'react';
import type { Hour, View } from '../lib/types';
import { condSl, dayName, deg, fmt, kmh, pct } from '../lib/text';
import { WeatherIcon } from './icons';
const ang = (h: number) => ((h - 12) / 24) * Math.PI * 2;
const pt = (h: number, r: number) => [200 + Math.sin(ang(h)) * r, 200 - Math.cos(ang(h)) * r] as const;
const arc = (a: number, b: number, r: number) => { const [x, y] = pt(a, r), [X, Y] = pt(b, r); return `M${x} ${y}A${r} ${r} 0 ${b - a > 12 ? 1 : 0} 1 ${X} ${Y}`; };
export function Dial({ v }: { v: View }) {
  const [sel, setSel] = useState<number | null>(null), ref = useRef<SVGSVGElement>(null);
  const hs = v.ahead.slice(0, 24), nowH = +v.now.slice(11, 13) + +v.now.slice(14, 16) / 60;
  const ts = hs.map((h) => h.temp), lo = Math.min(...ts), hi = Math.max(...ts), rad = (t: number) => 146 + ((t - lo) / Math.max(4, hi - lo)) * 30;
  const pts = hs.map((h) => pt(h.h, rad(h.temp)));
  const path = pts.map((p, i) => { if (!i) return `M${p[0]} ${p[1]}`; const a = pts[i - 1], m = [(a[0] + p[0]) / 2, (a[1] + p[1]) / 2]; return `Q${a[0]} ${a[1]} ${m[0]} ${m[1]}`; }).join('');
  // Verjetnost padavin kot gladek pas, ki sega od osnovnice proti sredini.
  const inner = hs.map((h) => pt(h.h, 136 - (h.pp || 0) * .3)), smooth = (a: readonly (readonly [number, number])[]) => a.map((p, i) => (i ? `Q${a[i - 1][0]} ${a[i - 1][1]} ${(a[i - 1][0] + p[0]) / 2} ${(a[i - 1][1] + p[1]) / 2}` : `L${p[0]} ${p[1]}`)).join('') + `L${a[a.length - 1][0]} ${a[a.length - 1][1]}`;
  const edge = hs.map((h) => pt(h.h, 136)), rain = `M${edge[0][0]} ${edge[0][1]}${smooth(inner)}${smooth([...edge].reverse())}Z`;
  const wetRuns = hs.reduce<[number, number][]>((a, h, i) => { if (!(h.mm > 0)) return a; const l = a[a.length - 1]; if (l && i > 0 && hs[i - 1].mm > 0) l[1]++; else a.push([h.h, h.h + 1]); return a; }, []);
  const d = v.days[0], sr = d.sunrise ? +d.sunrise.slice(11, 13) + +d.sunrise.slice(14, 16) / 60 : 0, ss = d.sunset ? +d.sunset.slice(11, 13) + +d.sunset.slice(14, 16) / 60 : 0;
  const pick = (e: React.PointerEvent) => { const b = ref.current!.getBoundingClientRect(), x = e.clientX - b.left - b.width / 2, y = e.clientY - b.top - b.height / 2; if (Math.hypot(x, y) < b.width * .27) return setSel(null); const h = Math.floor(((Math.atan2(x, -y) / (Math.PI * 2)) * 24 + 12 + 24.5) % 24); setSel(hs.findIndex((q) => q.h === h)); };
  const s: Hour | null = sel != null && sel >= 0 ? hs[sel] : null, c = s ?? v.live, code = c.code;
  const step = (k: number) => setSel((x) => { const n = (x ?? 0) + k; return n <= 0 ? null : Math.min(23, n); });
  return (
    <div className="dial" role="slider" tabIndex={0} aria-label="Ura v naslednjih 24 urah" aria-valuemin={0} aria-valuemax={23} aria-valuenow={sel ?? 0} aria-valuetext={`${s ? `ob ${s.h}. uri` : 'zdaj'}: ${deg(c.temp)}, ${condSl(code)}`}
      onKeyDown={(e) => { if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1); else if (e.key === 'Escape') setSel(null); }}>
      <svg ref={ref} viewBox="-14 -14 428 428" onPointerDown={(e) => { (e.target as Element).setPointerCapture?.(e.pointerId); pick(e); }} onPointerMove={(e) => (e.buttons || e.pointerType === 'mouse') && e.buttons ? pick(e) : undefined}>
        <circle cx="200" cy="200" r="190" className="d-rim" />
        {sr < ss && <path d={arc(sr, ss, 190)} className="d-day" />}
        {Array.from({ length: 24 }, (_, h) => { const a = pt(h, 187), b = pt(h, h % 6 ? 180 : 176), l = pt(h, 202); return <g key={h}><line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} className="d-tick" />{h % 3 === 0 && <text x={l[0]} y={l[1]} className="d-num">{h}</text>}</g>; })}
        <path d={rain} className="d-rain" />{wetRuns.map((r) => <path key={r[0]} d={arc(r[0], r[1], 134)} className="d-wet" />)}
        <circle cx="200" cy="200" r="140" className="d-base" />
        <path d={path} className="d-temp-glow" /><path d={path} className="d-temp" pathLength={1} />
        {[ts.indexOf(hi), ts.indexOf(lo)].map((i, k) => { const p = pts[i], o = pt(hs[i].h, rad(ts[i]) + (k ? -13 : -13)); return i > 0 && <g key={k}><circle cx={p[0]} cy={p[1]} r="3" className="d-ext" /><text x={o[0]} y={o[1]} className="d-lab">{fmt(ts[i])}°</text></g>; })}
        {(() => { const h = s ? s.h : nowH, a = pt(h, 192), b = pt(h, 142); return <g className="d-now"><line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} /><circle cx={a[0]} cy={a[1]} r="5" /></g>; })()}
      </svg>
      <div className="dial-mid">
        <span className="dial-when">{s ? `${dayName(s.date, v.now)} ob ${s.h}.00` : v.liveIsForecast ? 'iz napovedi' : 'zdaj'}</span>
        <strong className="dial-t">{fmt(c.temp)}<sup>°</sup></strong>
        <span className="dial-c"><WeatherIcon code={code} day={c.isDay} size={26} />{condSl(code)}</span>
        <span className="dial-f">{s ? `${pct(s.pp)} · ${kmh(s.gust)}` : `občutek ${deg(c.feels)}`}</span>
      </div>
    </div>
  );
}
