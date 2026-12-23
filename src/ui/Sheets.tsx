import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Place } from '../lib/types';
import { searchPlaces } from '../lib/weather';
import { KOPER, cacheCount, locate, type Settings, type WeatherState } from '../lib/store';
import { describe } from '../lib/cities';
import { prepare, stop, useVoice, voiceSize } from '../voice/player';
import { LEVELS, type Level } from '../personality/engine';
import { removeTrack, saveTrack, useMusic } from '../voice/music';
import { INTROS, removeMine, saveMine, startIntro, stopIntro, useIntro, type Intro } from '../voice/intro';
import { Globe } from './Globe';
import { Speak } from './Speak';
import { Icon } from './icons';
import { fmt } from '../lib/text';

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return <dialog ref={ref} className="sheet" onClose={onClose} onClick={(e) => e.target === ref.current && ref.current?.close()} aria-label={title}><div className="sheet-in"><header><h2>{title}</h2><button className="round" aria-label="Zapri" onClick={() => ref.current?.close()}><Icon n="close" /></button></header>{children}</div></dialog>;
}
export function PlacesSheet({ place, favs, setFavs, choose, onClose, moving, auto }: { place: Place; favs: Place[]; setFavs: (f: (p: Place[]) => Place[]) => void; choose: (p: Place) => void; onClose: () => void; moving: boolean; auto: (on: boolean) => void }) {
  const [q, setQ] = useState(''), [res, setRes] = useState<Place[] | null>(null), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => {
    if (q.trim().length < 2) { setRes(null); setMsg(''); return; } let on = true;
    const t = setTimeout(() => { setBusy(true); searchPlaces(q.trim()).then((r) => { if (on) { setRes(r); setMsg(r.length ? '' : 'Takega kraja ne najdem. Preverite zapis.'); } }).catch(() => on && setMsg(navigator.onLine ? 'Iskanje trenutno ne deluje.' : 'Iskanje potrebuje povezavo.')).finally(() => on && setBusy(false)); }, 350);
    return () => { on = false; clearTimeout(t); };
  }, [q]);
  const pick = (p: Place) => { choose(p); onClose(); }, isFav = favs.some((f) => f.id === place.id);
  const gps = async () => { setBusy(true); setMsg(''); try { const c = await locate(); auto(true); pick({ id: 'auto', name: 'Moja lokacija', region: describe(c.lat, c.lon), ...c, auto: true }); } catch (e) { setMsg((e as Error).message); } finally { setBusy(false); } };
  return (
    <Sheet title="Lokacija" onClose={onClose}>
      <input className="search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Poišči kraj kjerkoli na svetu" aria-label="Poišči kraj" autoComplete="off" />
      <p className="status" role="status">{busy ? 'Iščem …' : msg}</p>
      {res && res.length > 0 && <ul className="places">{res.map((p) => <li key={p.id}><button onClick={() => pick(p)}><b>{p.name}</b><small>{p.region}</small></button></li>)}</ul>}
      <div className="row"><button className="speak wide" onClick={gps} disabled={busy}><Icon n="pin" /><span>Uporabi mojo lokacijo</span></button><button className="speak wide" data-on={isFav} onClick={() => setFavs((f) => (isFav ? f.filter((x) => x.id !== place.id) : [...f, place]))}><Icon n="star" /><span>{isFav ? `Odstrani ${place.name}` : `Shrani ${place.name}`}</span></button></div>
      <h3>Shranjene lokacije</h3>
      <ul className="places">{[...(favs.some((f) => f.id === KOPER.id) ? [] : [KOPER]), ...favs].map((p) => <li key={p.id}><button aria-current={p.id === place.id} onClick={() => pick(p)}><b>{p.name}</b><small>{p.region}</small></button></li>)}</ul>
      <Globe place={place} places={favs} moving={moving} onPick={(lat, lon) => pick({ id: `p${lat.toFixed(2)},${lon.toFixed(2)}`, name: describe(lat, lon), region: `${fmt(Math.abs(lat), 2)}° ${lat < 0 ? 'J' : 'S'}, ${fmt(Math.abs(lon), 2)}° ${lon < 0 ? 'Z' : 'V'}`, lat, lon })} />
      <p className="note">Globus vrtite s potegom, z dotikom izberete točko. Temna stran je tam, kjer je zdaj res noč.</p>
    </Sheet>);
}
const Toggle = ({ on, set, label, hint }: { on: boolean; set: (b: boolean) => void; label: string; hint?: string }) => <label className="tog"><span>{label}{hint && <small>{hint}</small>}</span><input type="checkbox" role="switch" checked={on} onChange={(e) => set(e.target.checked)} /></label>;
export interface InstallEvent extends Event { prompt: () => Promise<void> }
export function SettingsSheet({ s, set, w, place, onClose, onBoot, install, geo }: { s: Settings; set: (f: (p: Settings) => Settings) => void; w: WeatherState; place: Place; onClose: () => void; onBoot: () => void; install: InstallEvent | null; geo: string }) {
  const vs = useVoice(), up = (p: Partial<Settings>) => set((x) => ({ ...x, ...p })), [sw, setSw] = useState('PREVERJAM');
  useEffect(() => { (async () => { if (!('serviceWorker' in navigator)) return setSw('NI PODPRT'); const reg = await navigator.serviceWorker.getRegistration(); setSw(reg?.active ? 'PRIPRAVLJEN' : 'NI AKTIVEN'); })().catch(() => setSw('NI AKTIVEN')); }, []);
  const standalone = useMemo(() => matchMedia('(display-mode: standalone)').matches, []), v = w.view;
  const time = w.lastSuccess ? new Date(w.lastSuccess).toLocaleString('sl-SI', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'ŠE NI';
  const rows: [string, string, boolean][] = [
    ['Vremenski vir', w.loading ? 'PRENAŠAM' : !w.online ? 'BREZ POVEZAVE' : w.error ? 'NEDOSEGLJIV' : w.lastSuccess ? 'OPEN-METEO, DOSEGLJIV' : 'NEZNANO', !w.error && w.online && !!w.lastSuccess], ['Zadnja posodobitev', time, !!w.lastSuccess],
    ['Napoved', !v ? 'NI PODATKOV' : v.liveIsForecast ? 'SHRANJENA, STARA' : `AKTUALNA, ${v.days.length} DNI`, !!v && !v.liveIsForecast], ['Lokacija', `${place.name.toUpperCase()}${place.auto ? ' (GPS)' : ''}`, true], ['Geolokacija', geo, geo === 'DOVOLJENA'],
    ['Povezava', w.online ? 'VZPOSTAVLJENA' : 'PREKINJENA', w.online], ['Shranjene napovedi', `${cacheCount()}${w.stored ? '' : ', TRENUTNA NI SHRANJENA'}`, w.stored], ['Delovanje brez povezave', sw, sw === 'PRIPRAVLJEN'],
    ['Lokalna analiza', v ? 'DELUJE' : 'ČAKA NA PODATKE', !!v], ['Glas', vs.status === 'loading' ? `PRENAŠAM ${Math.round(vs.progress * 100)} %` : vs.status === 'error' ? 'NAPAKA' : vs.loaded.includes(s.lang) ? 'NALOŽEN' : 'NI NALOŽEN', vs.loaded.includes(s.lang)]];
  return (
    <Sheet title="Sistem in nastavitve" onClose={onClose}>
      <dl className="sys">{rows.map(([k, val, ok]) => <div key={k} data-ok={ok}><dt>{k}</dt><dd>{val}</dd></div>)}</dl>{w.error && <p className="err">{w.error}</p>}
      <h3>Glas</h3>
      <Toggle on={s.voice} set={(b) => up({ voice: b })} label="Aresov glas" hint="Umetno ustvarjen, predvaja se z naprave" />
      {s.voice && <><div className="seg" role="group" aria-label="Jezik glasu">{([['en', 'Britanska angleščina'], ['sl', 'Slovenščina']] as const).map(([k, n]) => <button key={k} aria-pressed={s.lang === k} onClick={() => up({ lang: k })}>{n}</button>)}</div><label className="rng"><span>Hitrost govora<b>{fmt(s.rate, 2)}×</b></span><input type="range" min=".75" max="1.300" step=".05" value={s.rate} onChange={(e) => up({ rate: +e.target.value })} /></label>
        <Speak ids={[s.sir ? 'test.sir' : 'test']} label="Predvajaj testni stavek" />{!vs.loaded.includes(s.lang) && vs.status !== 'loading' && <button className="link" onClick={() => void prepare(s.lang).catch(() => {})}>Prenesi glas za uporabo brez povezave ({voiceSize[s.lang]} MB)</button>}
        <Toggle on={s.voiceAlerts} set={(b) => up({ voiceAlerts: b })} label="Glasovna opozorila" hint="Novo opozorilo prebere, ko je aplikacija odprta" /></>}
      <Toggle on={s.mic} set={(b) => up({ mic: b })} label="Vprašanja z mikrofonom" hint="Prepoznavanje opravi brskalnik in lahko zvok pošlje svojemu ponudniku (v Chromu Googlu)" />
      <h3>Aresova osebnost</h3>
      <div className="levels" role="radiogroup" aria-label="Aresova osebnost">{(Object.keys(LEVELS) as Level[]).map((k) => <label key={k}><input type="radio" name="humour" checked={s.humour === k} onChange={() => up({ humour: k })} /><span>{LEVELS[k].sl}<small>{LEVELS[k].hint}</small></span></label>)}</div>
      <p className="note">Ob nevarnem vremenu imata na vsaki stopnji prednost opozorilo in nasvet.</p>
      <h3>Prikaz</h3>
      <Toggle on={s.boot} set={(b) => up({ boot: b })} label="Zagonska animacija" /><button className="link" onClick={onBoot}>Pokaži jo zdaj</button>
      <div className="seg" role="group" aria-label="Vremenski učinki">{([['full', 'Animirano'], ['calm', 'Mirujoče'], ['off', 'Izklopljeno']] as const).map(([k, n]) => <button key={k} aria-pressed={s.fx === k} onClick={() => up({ fx: k })}>{n}</button>)}</div>
      <Toggle on={s.sir} set={(b) => up({ sir: b })} label="Angleški glas uporablja naziv »sir«" />
      {s.boot && <IntroPicker s={s} up={up} />}
      <MusicPicker s={s} up={up} />
      <h3>Lokacija</h3><Toggle on={s.autoLoc} set={(b) => up({ autoLoc: b })} label="Samodejno osveževanje lokacije" hint="Deluje, ko je izbrana Moja lokacija in je dostop dovoljen" />
      <h3>Namestitev</h3>{standalone ? <p>Aplikacija je nameščena.</p> : install ? <button className="speak wide" onClick={() => void install.prompt()}><Icon n="plus" /><span>Namesti na napravo</span></button> : <p className="note">V Chromu na Androidu odprite meni ⋮ in izberite Dodaj na začetni zaslon.</p>}
      <p className="note">Podatki: <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a> (CC BY 4.0, nekomercialna uporaba), radar <a href="https://www.rainviewer.com/" target="_blank" rel="noreferrer">RainViewer</a>, obrisi Natural Earth. Angleški glas: Kokoro-82M (Apache 2.0). Slovenski glas: <a href="https://github.com/dl1ch/open-slovene-speech" target="_blank" rel="noreferrer">Open Slovene Speech</a>, posnetki ARTUR 1.0, naglasi Sloleks 3.1 (<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a>), zvok je prilagojen.</p>
    </Sheet>);
}

function IntroPicker({ s, up }: { s: Settings; up: (p: Partial<Settings>) => void }) {
  const [err, setErr] = useState(''), ready = s.intro !== 'off' && (s.intro !== 'mine' || !!s.mineName);
  const pick = (f?: File) => { if (!f) return; setErr(''); stopIntro(); saveMine(f).then(() => up({ mineName: f.name }), (e: Error) => setErr(e.message)); };
  const sound = useIntro(), on = sound === 'playing' || sound === 'greeting';
  return (
    <><h3>Zvok ob zagonu</h3>
      <div className="levels" role="radiogroup" aria-label="Zvok ob zagonu">{(Object.keys(INTROS) as Intro[]).map((k) => <label key={k}><input type="radio" name="intro" checked={s.intro === k} onChange={() => { stopIntro(); up({ intro: k }); }} /><span>{INTROS[k].sl}<small>{INTROS[k].hint}</small></span></label>)}</div>
      {s.intro === 'mine' && <><p className="own mine"><label className="link">{s.mineName ? 'Zamenjaj zvok' : 'Izberi zvok s telefona'}<input className="sr" type="file" accept="audio/*,video/mp4" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} /></label>{s.mineName && <><span>{s.mineName}</span><button className="link" onClick={() => { stopIntro(); void removeMine(); up({ mineName: '' }); }}>Odstrani</button></>}</p>
        <p className="note">Predvaja se največ prvih 30 sekund. Datoteka ostane samo na tej napravi.{!s.mineName && ' Dokler je ne izberete, se predvaja »Zagon sistema«.'}</p></>}
      {err && <p className="err" role="alert">{err}</p>}
      {ready && <button className="speak wide" onClick={() => { if (on) return stopIntro(); stop(); void startIntro({ kind: s.intro, voice: s.voice, lang: s.lang, sir: s.sir }); }}><Icon n={on ? 'stop' : 'play'} /><span>{on ? 'Ustavi' : 'Preizkusi zvok'}</span></button>}
      <p className="note">Brskalnik zvok pogosto dovoli šele po dotiku. Takrat se na zagonskem zaslonu prikaže »Dotaknite se za zvok«.</p></>);
}
function MusicPicker({ s, up }: { s: Settings; up: (p: Partial<Settings>) => void }) {
  const [err, setErr] = useState(''), st = useMusic();
  const pick = (f?: File) => { if (!f) return; setErr(''); up({ introName: '' }); saveTrack(f).then(() => up({ music: true, introName: f.name }), (e: Error) => { setErr(e.message); up({ introName: s.introName }); }); };
  return (
    <><h3>Glasba v ozadju</h3>
      <p className="note">Vaša skladba se začne po zagonu in se ponavlja, dokler je aplikacija odprta. Med Aresovim govorom se stiša. Datoteka ostane samo na tej napravi.</p>
      <p className="own track"><label className="link">{s.introName ? 'Zamenjaj skladbo' : 'Izberi skladbo s telefona'}<input className="sr" type="file" accept="audio/*" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} /></label>{s.introName && <><span>{s.introName}</span><button className="link" onClick={() => { void removeTrack(); up({ introName: '' }); }}>Odstrani</button></>}</p>
      {err && <p className="err" role="alert">{err}</p>}
      {s.introName && <><Toggle on={s.music} set={(b) => up({ music: b })} label="Predvajaj v ozadju" hint={st === 'waiting' ? 'Začne se ob naslednjem dotiku' : st === 'error' ? 'Skladbe ni mogoče predvajati. Izberite jo znova.' : 'Hitro jo ustavite z noto na vrhu zaslona'} />
        <label className="rng"><span>Glasnost glasbe<b>{Math.round(s.musicLevel * 100)} %</b></span><input type="range" min=".05" max="1" step=".05" value={s.musicLevel} onChange={(e) => up({ musicLevel: +e.target.value })} /></label></>}</>);
}
