import { useEffect, useRef, useState } from 'react';
import type { Place, View } from '../lib/types';
import type { Level } from '../personality/engine';
import { respond, type Session, type Voiced } from '../personality/respond';
import { cap, dayName } from '../lib/text';
import { Speak, transcript } from '../ui/Speak';
import type { Lang } from '../voice/player';
import { Icon } from '../ui/icons';
export interface Msg { q?: string; r?: Voiced }
const ASK = ['Bo jutri deževalo?', 'Pripravi poročilo za naslednje tri dni', 'Kdaj naj pokosim travo?', 'Bo konec tedna burja?', 'Analiziraj naslednjih 48 ur', 'Primerjaj jutri in petek', 'Lahko jutri pripravim žar?', 'Kako zanesljiva je napoved?'];
export function ChatView({ v, sir, humour, lang, mic, onHear, places, log, setLog, session, onDay, onPlace }: { v: View | null; sir: boolean; humour: Level; lang: Lang; mic: boolean; onHear: (b: boolean) => void; places: Place[]; log: Msg[]; setLog: (f: (l: Msg[]) => Msg[]) => void; session: Session; onDay: (d: string) => void; onPlace: (p: Place) => void }) {
  const [q, setQ] = useState(''), end = useRef<HTMLDivElement>(null), [hear, setHear] = useState(false), [micErr, setMicErr] = useState('');
  const send = (t: string) => { const s = t.trim(); if (!s) return; setQ(''); setLog((l) => [...l, { q: s }, { r: respond(s, v, session, { sir, places, level: humour }) }].slice(-60)); };
  useEffect(() => { if (log.length) end.current?.scrollIntoView({ block: 'end' }); }, [log]);
  // Med poslušanjem mikrofona glasba utihne, sicer bi motila prepoznavanje.
  useEffect(() => { onHear(hear); return () => onHear(false); }, [hear]);
  const SR = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;
  const listen = () => { const r = new SR(); r.lang = 'sl-SI'; r.interimResults = false; setMicErr(''); setHear(true); r.onresult = (e: any) => send(e.results[0][0].transcript); r.onerror = (e: any) => setMicErr(e.error === 'not-allowed' ? 'Mikrofon ni dovoljen.' : 'Govora nisem prepoznal.'); r.onend = () => setHear(false); r.start(); };
  return (
    <section className="chat"><h1>Vprašajte Aresa</h1>
      {!log.length && <p className="lede">Sprašujte o vremenu za naslednjih sedem dni. Vprašanja prepoznavam po pravilih in odgovarjam iz napovedi, zato brez razprave o smislu življenja.</p>}
      <ol className="log" aria-live="polite">{log.map((m, i) => m.q ? <li key={i} className="me">{m.q}</li> : <li key={i} className="he">{m.r!.warn && <p className="warnline">{m.r!.warn}</p>}<p>{m.r!.text}</p>{m.r!.severe && m.r!.tip && <p>{m.r!.tip}</p>}{m.r!.quip && <p className="quip">{m.r!.quip}</p>}{!m.r!.severe && m.r!.tip && <p>{m.r!.tip}</p>}{m.r!.basis && <small className="basis">Podlaga: {m.r!.basis}</small>}
        {lang === 'en' && m.r!.say.length > 0 && <details className="tr"><summary>Angleško besedilo govora</summary><p lang="en">{transcript(m.r!.say, 'en')}</p></details>}
        <div className="acts"><Speak ids={m.r!.say} label="Poslušaj" />{m.r!.date && v?.days.some((d) => d.date === m.r!.date) && <button className="link" onClick={() => onDay(m.r!.date!)}>Odpri: {dayName(m.r!.date, v.now)}</button>}{m.r!.place && <button className="link" onClick={() => onPlace(m.r!.place!)}>Preklopi na {m.r!.place.name}</button>}</div>
        {m.r!.ask && <div className="chips small">{m.r!.ask.map((a) => <button key={a} onClick={() => send(a)}>{cap(a)}</button>)}</div>}</li>)}</ol>
      {!log.length && <div className="chips small">{ASK.map((a) => <button key={a} onClick={() => send(a)}>{a}</button>)}</div>}
      <div ref={end} className="end" />
      <form className="ask" onSubmit={(e) => { e.preventDefault(); send(q); }}><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={hear ? 'Poslušam …' : 'Bo jutri primerno za tenis?'} aria-label="Vprašanje" enterKeyHint="send" autoComplete="off" />{mic && SR && <button type="button" className="round" data-on={hear} disabled={hear} onClick={listen} aria-label="Vprašaj z glasom"><Icon n="mic" /></button>}<button className="round" aria-label="Pošlji" disabled={!q.trim()}><Icon n="send" /></button></form>{micErr && <p className="err" role="alert">{micErr}</p>}
    </section>);
}
