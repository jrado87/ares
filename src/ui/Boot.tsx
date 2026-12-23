/** Zagon: vsaka vrstica opisuje korak, ki se res izvaja, in dobi kljukico šele, ko je opravljen. */
import { useEffect, useRef, useState } from 'react';
import type { Settings, WeatherState } from '../lib/store';
import { resumeIntro, startIntro, stopIntro, useIntro } from '../voice/intro';
import { Core } from './Core';
import { Emblem } from './icons';
export function Boot({ w, name, s, onDone }: { w: WeatherState; name: string; s: Settings; onDone: () => void }) {
  const [t, setT] = useState(0), done = useRef(onDone); done.current = onDone;
  // Brskalnik zvok pogosto zadrži do prvega dotika. Takrat zagon počaka do 8 sekund, nato nadaljuje brez zvoka.
  const sound = useIntro(), waiting = sound === 'blocked' && t < 21, powering = sound === 'playing', busy = waiting || powering || (sound === 'loading' && t < 14);
  const settled = !w.loading && (!!w.view || !!w.error), out = !busy && ((settled && t >= 5) || t >= 14);
  useEffect(() => { void startIntro({ kind: s.intro, voice: s.voice, lang: s.lang, sir: s.sir }); }, []);
  useEffect(() => { if (sound === 'blocked' && t >= 21) stopIntro(); }, [sound, t]);
  useEffect(() => { const i = setInterval(() => setT((x) => x + 1), 380); return () => clearInterval(i); }, []);
  useEffect(() => { if (!out) return; const i = setTimeout(() => done.current(), 1100); return () => clearTimeout(i); }, [out]);
  const still = s.fx !== 'full' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const h = new Date().getHours(), hi = s.voice && s.lang === 'en' && s.intro !== 'off' ? (s.sir ? 'Hello, sir' : 'Hello') : h < 5 ? 'Aha, še nekdo, ki ne spi' : h < 11 ? 'Jutro' : 'Evo me';
  const steps: [string, string | null][] = [
    ['Odpiram opazovalnico', t >= 1 ? 'odprta' : null], [`Iščem nebo nad krajem ${name}`, t >= 2 ? 'najdeno' : null],
    ['Berem napoved Open-Meteo', !w.loading && t >= 3 ? (w.error ? (w.view ? 'uporabljam shranjeno' : 'ni dosegljiva') : w.view ? 'prebrana' : 'čakam') : null],
    ['Tehtam veter, dež in temperaturo', settled && t >= 4 ? (w.view ? `${w.view.ahead.length} ur` : 'brez podatkov') : null]];
  return (
    <div className="boot" data-out={out} role="status" onClick={() => { if (waiting) resumeIntro(); }}>
      <div className="boot-in"><div className="core-box"><Core still={still} out={out} /><Emblem size={64} /></div><p className="boot-name">ARES</p><p className="boot-sub">Vremenska opazovalnica</p>
        <ul>{steps.map(([a, b], i) => <li key={a} data-on={t >= i} data-ok={!!b}><span>{a}</span><b>{b ?? '…'}</b></li>)}</ul>
        <p className="boot-hi" data-on={out}>{w.view ? `${hi}. Nebo je prebrano.` : `${hi}. Podatkov še nimam.`}</p></div>
      {waiting && <button className="boot-tap">Dotaknite se za zvok</button>}
      <button className="link" onClick={(e) => { e.stopPropagation(); stopIntro(); onDone(); }}>Preskoči</button>
    </div>);
}
