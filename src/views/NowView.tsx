import { useMemo, useState } from 'react';
import type { View } from '../lib/types';
import { computeAlerts, outdoorWindow, turns } from '../lib/analysis';
import { briefingText } from '../lib/assistant';
import { sayAlert, clean } from '../lib/speech';
import { DIRS, between, cap, clock, dirIx, fmt, mm, onDay, pct, tidy } from '../lib/text';
import { textOf, type Level } from '../personality/engine';
import { briefingPersona, voicedBriefing } from '../personality/respond';
import { memory } from '../lib/store';
import { Dial } from '../ui/Dial';
import { Chart } from '../ui/Chart';
import { Speak } from '../ui/Speak';
import { Icon } from '../ui/icons';

const Compass = ({ dir }: { dir: number }) => <svg viewBox="0 0 60 60" className="compass" aria-hidden="true"><circle cx="30" cy="30" r="25" />{[0, 90, 180, 270].map((a) => <line key={a} x1="30" y1="5" x2="30" y2="10" transform={`rotate(${a} 30 30)`} />)}{Number.isFinite(dir) && <path d="M30 11 36 40 30 35 24 40z" transform={`rotate(${dir + 180} 30 30)`} />}</svg>;
const Bar = ({ v, max }: { v: number; max: number }) => <span className="meter" aria-hidden="true"><i style={{ width: `${Math.min(100, ((v || 0) / max) * 100)}%` }} /></span>;

export function insight(v: View): string {
  const t = turns(v.ahead.slice(0, 48))[0], w = outdoorWindow(v.days[0], v) ?? (v.days[1] && outdoorWindow(v.days[1], v));
  const a = t ? `Razmere se ${t.kind === 'worse' ? 'poslabšajo' : 'izboljšajo'} ${onDay(t.hour.date, v.now)} po ${t.hour.h}. uri.` : 'V naslednjih 48 urah izrazite spremembe ne pričakujem.';
  return tidy(`${a} ${w ? `Za zunanja opravila priporočam ${onDay(w.date, v.now)} ${between(w.from, w.to)}.` : 'Zunanja opravila bi, če je le mogoče, prestavil.'}`);
}
export function Alerts({ v, sirSpeak = true }: { v: View; sirSpeak?: boolean }) {
  const al = useMemo(() => computeAlerts(v), [v]);
  if (!al.length) return <p className="quiet">Po mojih izračunih ni razlogov za opozorilo.</p>;
  return <ul className="alerts">{al.map((a) => <li key={a.type + a.date} data-level={a.level}><Icon n="warn" /><div><b>{a.title}<span>{['', 'pozornost', 'povečana nevarnost', 'velika nevarnost'][a.level]}</span></b><p>{a.text} {a.advice}</p></div>{sirSpeak && <Speak ids={clean([...sayAlert(a, v), 'own'])} label={`Preberi opozorilo: ${a.title}`} mini />}</li>)}</ul>;
}
export function NowView({ v, sir, humour }: { v: View; sir: boolean; humour: Level }) {
  const [sel, setSel] = useState<number | null>(null), c = v.live, d = v.days[0], h48 = v.ahead.slice(0, 48);
  const p24 = v.ahead[24]?.pressure - c.pressure, brief = useMemo(() => briefingText(v), [v]);
  const sun = useMemo(() => { const n = v.now, next = v.days[1]; return n < d.sunrise ? ['Do vzhoda', d.sunrise] : n < d.sunset ? ['Do zahoda', d.sunset] : next ? ['Do vzhoda', next.sunrise] : ['', '']; }, [v, d]);
  const left = sun[1] ? Math.max(0, (Date.parse(sun[1] + 'Z') - Date.parse(v.now + 'Z')) / 60000) : NaN;
  // Ena izbira na prevzeto napoved in uro.
  const b = useMemo(() => briefingPersona(v, humour, memory), [v.fetchedAt, v.place.id, v.now.slice(0, 13), humour]);
  const lab = (h: { date: string; h: number }) => `${onDay(h.date, v.now)} ${h.h}.00`;
  return (
    <>
      <div className="hero">
        <Dial v={v} />
        <div className="readouts">
          <div className="wide"><Compass dir={c.dir} /><div><dt>Veter</dt><dd>{fmt(c.wind)}<small> km/h {Number.isFinite(c.dir) ? DIRS[dirIx(c.dir)] : ''}</small></dd></div><div><dt>Sunki</dt><dd>{fmt(c.gust)}<small> km/h</small></dd></div></div>
          <div><dt>Padavine</dt><dd>{fmt(c.mm, 1)}<small> mm</small></dd><span className="sub">danes {mm(d.mm)}, {pct(d.pp)}</span></div>
          <div><dt>Vlažnost</dt><dd>{fmt(c.rh)}<small> %</small></dd><Bar v={c.rh} max={100} /></div>
          <div><dt>Tlak</dt><dd>{fmt(c.pressure)}<small> hPa</small></dd><span className="sub">{Number.isFinite(p24) ? `v 24 h ${Math.abs(p24) < 1 ? 'enak' : `${p24 > 0 ? '+' : '−'}${fmt(Math.abs(p24))} hPa`}` : ''}</span></div>
          <div><dt>Oblačnost</dt><dd>{fmt(c.cloud)}<small> %</small></dd><Bar v={c.cloud} max={100} /></div>
          <div><dt>UV-indeks</dt><dd>{fmt(c.uv)}</dd><span className="sub">danes do {fmt(d.uv)}</span></div>
          <div><dt>Sonce</dt><dd className="sun">{clock(d.sunrise)}<small> do </small>{clock(d.sunset)}</dd><span className="sub">{Number.isFinite(left) ? `${sun[0].toLowerCase()} ${left >= 60 ? `${Math.floor(left / 60)} h ` : ''}${Math.floor(left % 60)} min` : ''}</span></div>
        </div>
      </div>
      <section className="say"><p>{insight(v)}</p>{b.severe && <p className="tip">V napovedi je nevarno vreme. Najprej preberite opozorila spodaj.</p>}{b.close && <p className="quip">{textOf(b.close)}</p>}{!b.severe && b.tip && <p className="tip">{textOf(b.tip)}</p>}<Speak ids={() => voicedBriefing(v, sir, b)} label="Poslušaj dnevno poročilo" /></section>
      <section className="block"><h2>Opozorila</h2><Alerts v={v} /><p className="note">Lasten izračun iz napovedi, ne uradna opozorila. Uradna objavljata <a href="https://meteo.arso.gov.si/met/sl/warning/" target="_blank" rel="noreferrer">ARSO</a> in <a href="https://meteoalarm.org/" target="_blank" rel="noreferrer">Meteoalarm</a>.</p></section>
      <section className="block"><h2>Naslednjih 48 ur</h2><div className="charts">
        <Chart hours={h48} title="Temperatura" unit="°C" series={[{ key: 'temp', name: 'Temperatura', kind: 'line', tone: 'a' }]} digits={1} sel={sel} onSel={setSel} label={lab} />
        <Chart hours={h48} title="Verjetnost padavin" unit="%" series={[{ key: 'pp', name: 'Verjetnost', kind: 'bar', tone: 'a' }]} min={0} max={100} sel={sel} onSel={setSel} label={lab} />
      </div></section>
      <section className="block"><h2>Dnevno poročilo</h2><dl className="brief">{brief.map((b) => <div key={b.heading}><dt>{b.heading}</dt><dd>{cap(b.text)}</dd></div>)}</dl><p className="note">Govorjena različica izhaja iz istih podatkov; jezik glasu izberete v nastavitvah.</p></section>
    </>
  );
}
