import { useContext, useEffect, useRef, useState } from 'react';
import type { Day, View } from '../lib/types';
import { outdoorWindow, reasonSl, turns } from '../lib/analysis';
import { clean, sayDay } from '../lib/speech';
import { SHORT, between, cap, clock, condSl, dateSl, dayName, deg, dirName, fmt, kmh, mm, onDay, pct, tidy, weekday } from '../lib/text';
import { Chart } from '../ui/Chart';
import { flavour } from '../personality/respond';
import { memory } from '../lib/store';
import { Speak, VoiceCfg } from '../ui/Speak';
import { Icon, WeatherIcon, WindArrow } from '../ui/icons';
const PARTS: [string, number, number][] = [['Noč', 0, 6], ['Dopoldne', 6, 12], ['Popoldne', 12, 18], ['Večer', 18, 24]];
function Detail({ d, v }: { d: Day; v: View }) {
  const { humour } = useContext(VoiceCfg), [sel, setSel] = useState<number | null>(null), hs = d.hours, w = outdoorWindow(d, v), ts = turns(hs).filter((t) => t.hour.t >= v.now.slice(0, 13)), mark = hs.findIndex((h) => h.t.slice(0, 13) === v.now.slice(0, 13));
  const mx = Math.max(...hs.map((h) => h.mm || 0));
  return (
    <div className="detail">
      <div className="say"><p>{tidy(`${cap(condSl(d.code))}, od ${deg(d.tmin)} do ${deg(d.tmax)}. ${ts.length ? ts.slice(0, 2).map((t) => `Po ${t.hour.h}. uri se razmere ${t.kind === 'worse' ? 'poslabšajo' : 'izboljšajo'}.`).join(' ') : 'Dan bo brez izrazitih preobratov.'} ${w ? `Najboljši čas zunaj je ${between(w.from, w.to)}; ${reasonSl(w.why, w, 'walking')}.` : 'Primernega okna za bivanje zunaj ne vidim.'}`)}</p><Speak ids={() => { const s = clean(sayDay(d, v)), q = flavour(s, v, d.date, humour, memory); return q ? [...s, q] : s; }} label="Poslušaj napoved za ta dan" /></div>
      <dl className="facts">
        <div><dt>Padavine</dt><dd>{mm(d.mm)}, {pct(d.pp)}</dd></div>{d.snow > 0 && <div><dt>Novi sneg</dt><dd>{fmt(d.snow, 1)} cm</dd></div>}
        <div><dt>Veter</dt><dd><WindArrow dir={d.dir} /> {dirName(d.dir)} do {kmh(d.wind)}</dd></div><div><dt>Najmočnejši sunki</dt><dd>{kmh(d.gust)}</dd></div>
        <div><dt>Vlažnost</dt><dd>{pct(d.rh)}</dd></div><div><dt>UV-indeks</dt><dd>{fmt(d.uv, 1)}</dd></div><div><dt>Sončni vzhod</dt><dd>{clock(d.sunrise)}</dd></div><div><dt>Sončni zahod</dt><dd>{clock(d.sunset)}</dd></div>
      </dl>
      <ol className="parts">{PARTS.map(([n, a, b]) => { const p = hs.filter((h) => h.h >= a && h.h < b); if (!p.length) return null; const top = p.reduce((x, y) => (y.code > x.code ? y : x)); return <li key={n}><span>{n}</span><WeatherIcon code={top.code} day={p[3]?.isDay} size={34} /><b>{fmt(p.reduce((s, h) => s + h.temp, 0) / p.length)}°</b><small>{condSl(top.code)}</small></li>; })}</ol>
      <div className="charts">
        <Chart hours={hs} title="Temperatura" unit="°C" digits={1} series={[{ key: 'temp', name: 'Temperatura', kind: 'line', tone: 'a' }]} sel={sel} onSel={setSel} mark={mark} />
        <Chart hours={hs} title="Padavine" unit="mm" digits={1} min={0} max={Math.max(1, mx)} series={[{ key: 'mm', name: 'Količina', kind: 'bar', tone: 'a' }]} sel={sel} onSel={setSel} mark={mark} />
        <Chart hours={hs} title="Hitrost vetra" unit="km/h" min={0} max={20} series={[{ key: 'wind', name: 'Hitrost', kind: 'line', tone: 'a' }]} sel={sel} onSel={setSel} mark={mark} />
        <Chart hours={hs} title="Sunki vetra" unit="km/h" min={0} max={20} series={[{ key: 'gust', name: 'Sunki', kind: 'line', tone: 'b' }]} sel={sel} onSel={setSel} mark={mark} />
      </div>
      <details className="hourly"><summary>Urna napoved v tabeli</summary><div className="scroll"><table><thead><tr><th>Ura</th><th>Vreme</th><th>°C</th><th>Občutek</th><th>Padavine</th><th>Veter</th><th>Sunki</th><th>Vlaga</th><th>UV</th></tr></thead>
        <tbody>{hs.map((h) => <tr key={h.t} data-past={h.t < v.now.slice(0, 13)}><th>{h.h}.00</th><td><WeatherIcon code={h.code} day={h.isDay} size={24} /><span className="sr">{condSl(h.code)}</span></td><td>{fmt(h.temp, 1)}</td><td>{fmt(h.feels)}</td><td>{fmt(h.mm, 1)} mm, {pct(h.pp)}</td><td>{fmt(h.wind)} {dirName(h.dir)}</td><td>{fmt(h.gust)}</td><td>{pct(h.rh)}</td><td>{fmt(h.uv, 1)}</td></tr>)}</tbody></table></div></details>
    </div>);
}
export function WeekView({ v, focus }: { v: View; focus: string | null }) {
  const [open, setOpen] = useState<string | null>(focus ?? null), lo = Math.min(...v.days.map((d) => d.tmin)), hi = Math.max(...v.days.map((d) => d.tmax)), box = useRef<HTMLOListElement>(null);
  useEffect(() => { if (focus) { setOpen(focus); requestAnimationFrame(() => box.current?.querySelector(`[data-d="${focus}"]`)?.scrollIntoView({ block: 'start' })); } }, [focus]);
  return (
    <section><h1>Sedem dni{v.days.length < 7 && <small> ({v.days.length} iz shranjene napovedi)</small>}</h1>
      <ol className="week" ref={box}>{v.days.map((d) => { const on = open === d.date; return (
        <li key={d.date} data-d={d.date} data-open={on}>
          <button aria-expanded={on} onClick={() => setOpen(on ? null : d.date)} aria-label={`${cap(dayName(d.date, v.now))}, ${dateSl(d.date)}: ${condSl(d.code)}, od ${deg(d.tmin)} do ${deg(d.tmax)}, padavine ${pct(d.pp)}`}>
            <span className="w-day"><b>{cap(onDay(d.date, v.now).startsWith('v ') ? dayName(d.date, v.now) : onDay(d.date, v.now))}</b><small>{SHORT[weekday(d.date)]} {dateSl(d.date)}</small></span>
            <span className="w-cond"><WeatherIcon code={d.code} size={36} /><small>{condSl(d.code)}</small></span>
            <span className="w-temp"><em>{fmt(d.tmin)}°</em><i><u style={{ left: `${((d.tmin - lo) / (hi - lo || 1)) * 100}%`, right: `${((hi - d.tmax) / (hi - lo || 1)) * 100}%` }} /></i><strong>{fmt(d.tmax)}°</strong></span>
            <span className="w-rain"><i style={{ height: `${Math.max(3, d.pp || 0)}%` }} /><span>{pct(d.pp)}<small>{mm(d.mm)}</small></span></span>
            <span className="w-wind"><WindArrow dir={d.dir} /><span>{fmt(d.wind)}<small>sunki {fmt(d.gust)} km/h</small></span></span>
            <span className="w-chev"><Icon n="chevron" size={18} /></span>
          </button>{on && <Detail d={d} v={v} />}
        </li>); })}</ol></section>);
}
