/** Urni graf z enim merilom, križno črto in vrednostjo ob dotiku. */
import { useId, useRef, useState } from 'react';
import type { Hour } from '../lib/types';
import { fmt } from '../lib/text';
export interface Series { key: keyof Hour; name: string; kind: 'line' | 'bar'; tone: 'a' | 'b' }
interface P { hours: Hour[]; title: string; unit: string; series: Series[]; digits?: number; min?: number; max?: number; sel: number | null; onSel: (i: number | null) => void; label?: (h: Hour) => string; mark?: number }
const nice = (span: number) => { const p = 10 ** Math.floor(Math.log10(span || 1)), k = span / p; return (k > 5 ? 2 : k > 2.5 ? 1 : k > 1.2 ? .5 : .25) * p; };
export function Chart({ hours, title, unit, series, digits = 0, min, max, sel, onSel, label = (h) => `${h.h}.00`, mark }: P) {
  const ref = useRef<SVGSVGElement>(null), id = useId(), [focus, setFocus] = useState(false);
  const W = 640, H = 170, L = 34, R = 10, T = 14, B = 24, all = series.flatMap((s) => hours.map((h) => h[s.key] as number)).filter(Number.isFinite);
  if (!all.length) return <figure className="chart"><figcaption><b>{title}</b></figcaption><p className="muted">Vir za ta dan nima podatka.</p></figure>;
  let lo = min ?? Math.min(...all), hi = Math.max(max ?? -Infinity, ...all); if (hi - lo < 1) hi = lo + 1;
  const st = nice(hi - lo); lo = min ?? Math.floor(lo / st) * st; hi = Math.ceil(hi / st - 1e-9) * st;
  const n = hours.length, bw = (W - L - R) / n, x = (i: number) => L + bw * (i + .5), y = (v: number) => T + (H - T - B) * (1 - (v - lo) / (hi - lo));
  const ticks = Array.from({ length: Math.round((hi - lo) / st) + 1 }, (_, i) => lo + i * st), every = n > 30 ? 6 : 3;
  const at = (e: React.PointerEvent) => { const b = ref.current!.getBoundingClientRect(); onSel(Math.max(0, Math.min(n - 1, Math.floor((((e.clientX - b.left) / b.width) * W - L) / bw)))); };
  const line = (k: keyof Hour) => { let up = false; return hours.map((h, i) => { const v = h[k] as number; if (!Number.isFinite(v)) { up = false; return ''; } const c = `${up ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`; up = true; return c; }).join(''); };
  const s = sel != null ? hours[sel] : null;
  return (
    <figure className="chart">
      <figcaption><b>{title}</b><span className="unit">{unit}</span>{series.length > 1 && <span className="legend">{series.map((q) => <i key={q.name} className={`k-${q.tone}`}>{q.name}</i>)}</span>}
        <output>{s ? <><em>{label(s)}</em> {series.map((q) => `${series.length > 1 ? q.name.toLowerCase() + ' ' : ''}${fmt(s[q.key] as number, digits)}`).join(' · ')} {unit}</> : null}</output></figcaption>
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} tabIndex={0} role="img" aria-label={`${title}: od ${fmt(Math.min(...all), digits)} do ${fmt(Math.max(...all), digits)} ${unit}. S puščicama se premikate po urah.`}
        onPointerDown={at} onPointerMove={(e) => (e.pointerType === 'mouse' || e.buttons) && at(e)} onPointerLeave={(e) => e.pointerType === 'mouse' && onSel(null)} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
        onKeyDown={(e) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); onSel(Math.max(0, Math.min(n - 1, (sel ?? -1) + d))); } }} data-focus={focus}>
        <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--s-a)" stopOpacity=".22" /><stop offset="1" stopColor="var(--s-a)" stopOpacity="0" /></linearGradient></defs>
        {ticks.map((t) => <g key={t}><line x1={L} x2={W - R} y1={y(t)} y2={y(t)} className="grid" /><text x={L - 6} y={y(t) + 4} className="ax" textAnchor="end">{fmt(t, st < 1 ? 1 : 0)}</text></g>)}
        {hours.map((h, i) => h.h % every === 0 && <text key={i} x={x(i)} y={H - 6} className="ax" textAnchor="middle">{h.h}</text>)}
        {hours.map((h, i) => i > 0 && h.h === 0 && <line key={i} x1={x(i) - bw / 2} x2={x(i) - bw / 2} y1={T} y2={H - B} className="mid" />)}
        {mark != null && mark >= 0 && <line x1={x(mark)} x2={x(mark)} y1={T - 6} y2={H - B} className="nowline" />}
        {series.map((q) => q.kind === 'bar'
          ? hours.map((h, i) => { const v = h[q.key] as number, bh = y(lo) - y(v), w = Math.min(24, Math.max(2, bw - 3)); return v > lo ? <path key={q.name + i} className={`bar ${q.tone}${sel === i ? ' on' : ''}`} d={`M${x(i) - w / 2} ${y(lo)}v${-Math.max(0, bh - 3)}q0 -3 3 -3h${Math.max(0, w - 6)}q3 0 3 3v${Math.max(0, bh - 3)}z`} /> : null; })
          : <g key={q.name}>{series.length === 1 && <path d={`${line(q.key)}L${x(n - 1)} ${y(lo)}L${x(0)} ${y(lo)}Z`} fill={`url(#${id})`} />}<path d={line(q.key)} pathLength={1} className={`line ${q.tone}`} /></g>)}
        {s && <g><line x1={x(sel!)} x2={x(sel!)} y1={T} y2={H - B} className="cross" />{series.map((q) => q.kind === 'line' && Number.isFinite(s[q.key]) && <circle key={q.name} cx={x(sel!)} cy={y(s[q.key] as number)} r="5" className={`dot ${q.tone}`} />)}</g>}
      </svg>
    </figure>
  );
}
