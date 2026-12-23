import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Place } from './lib/types';
import { DEFAULTS, KOPER, km, locate, memory, useStored, useWeather, type Settings } from './lib/store';
import { CITIES, describe } from './lib/cities';
import { clock, dateSl } from './lib/text';
import { localIso } from './lib/weather';
import { computeAlerts } from './lib/analysis';
import { clean, sayAlert } from './lib/speech';
import { speak, useSpeaking } from './voice/player';
import { stopIntro, useIntro } from './voice/intro';
import { onMusicStopped, setMusic } from './voice/music';
import { newSession } from './personality/respond';
import { Boot } from './ui/Boot';
import { Scene } from './ui/Scene';
import { VoiceCfg } from './ui/Speak';
import { Emblem, Icon } from './ui/icons';
import { PlacesSheet, SettingsSheet, type InstallEvent } from './ui/Sheets';
import { NowView } from './views/NowView';
import { WeekView } from './views/WeekView';
import { PlanView } from './views/PlanView';
import { ChatView, type Msg } from './views/ChatView';
const MapView = lazy(() => import('./views/MapView'));
type Tab = 'now' | 'week' | 'plan' | 'map' | 'chat';
const TABS: [Tab, string][] = [['now', 'Zdaj'], ['week', '7 dni'], ['plan', 'Načrt'], ['map', 'Zemljevid'], ['chat', 'ARES']];

export default function App() {
  const [s, setS] = useStored<Settings>('settings', DEFAULTS), [place, setPlace] = useStored<Place>('place', KOPER), [favs, setFavs] = useStored<Place[]>('favs', []);
  const w = useWeather(place), v = w.view, [tab, setTab] = useState<Tab>('now'), [sheet, setSheet] = useState<'places' | 'sys' | null>(null), [boot, setBoot] = useState(s.boot), [focus, setFocus] = useState<string | null>(null);
  const [log, setLog] = useState<Msg[]>([]), session = useRef(newSession(memory)), [install, setInstall] = useState<InstallEvent | null>(null), [geo, setGeo] = useState('ŠE NI ZAHTEVANA');
  const places = useMemo(() => [...favs, KOPER, ...CITIES], [favs]), cfg = useMemo(() => ({ on: s.voice, rate: s.rate, lang: s.lang, humour: s.humour }), [s.voice, s.rate, s.lang, s.humour]);
  useEffect(() => { const f = (e: Event) => { e.preventDefault(); setInstall(e as InstallEvent); }, g = () => setInstall(null); addEventListener('beforeinstallprompt', f); addEventListener('appinstalled', g); return () => { removeEventListener('beforeinstallprompt', f); removeEventListener('appinstalled', g); }; }, []);
  useEffect(() => { let p: PermissionStatus; const f = () => setGeo({ granted: 'DOVOLJENA', denied: 'ZAVRNJENA', prompt: 'ŠE NI ZAHTEVANA' }[p.state]); navigator.permissions?.query({ name: 'geolocation' }).then((x) => { p = x; f(); x.onchange = f; }).catch(() => setGeo('NEZNANO')); }, []);
  // Lokacijo osvežimo le, če je bila že dovoljena in izbrana.
  useEffect(() => {
    if (!s.autoLoc || !place.auto || geo !== 'DOVOLJENA') return;
    const f = () => { if (!document.hidden) locate().then((c) => { if (km(c, place) > 3) setPlace({ id: 'auto', name: 'Moja lokacija', region: describe(c.lat, c.lon), ...c, auto: true }); }).catch(() => {}); };
    f(); document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f);
  }, [s.autoLoc, place, geo]);
  useEffect(() => {
    if (!v || !s.voice || !s.voiceAlerts || boot || !(navigator as any).userActivation?.hasBeenActive) return;
    const seen: string[] = JSON.parse(localStorage.getItem('ares.spoken') ?? '[]'), fresh = computeAlerts(v).filter((a) => !seen.includes(`${place.id}|${a.type}|${a.date}`));
    if (!fresh.length) return;
    localStorage.setItem('ares.spoken', JSON.stringify([...seen, ...fresh.map((a) => `${place.id}|${a.type}|${a.date}`)].slice(-80)));
    void speak(clean([...fresh.slice(0, 3).flatMap((a) => sayAlert(a, v)), 'own']), s.rate, s.lang);
  }, [v?.fetchedAt, s.voice, s.voiceAlerts, boot]);
  // Skladba v ozadju počaka, da se končata zagon in pozdrav, med govorom pa se stiša.
  const intro = useIntro(), speaking = useSpeaking(), [hear, setHear] = useState(false), track = !!s.introName;
  useEffect(() => { setMusic({ on: s.music && track && !boot && intro === 'idle' && !hear, level: s.musicLevel, duck: speaking }); }, [s.music, track, s.introName, s.musicLevel, boot, intro, speaking, hear]);
  useEffect(() => { onMusicStopped(() => setS((x) => ({ ...x, music: false }))); if ((s.intro as string) === 'own') setS((x) => ({ ...x, intro: 'chime' })); }, []);
  const go = useCallback((t: Tab, d: string | null = null) => { setFocus(d); setTab(t); if (!d) scrollTo(0, 0); }, []);
  const dark = v ? v.liveIsForecast : false, savedAt = v ? localIso(v.fetchedAt, v.offset) : '';
  if (boot) return <Boot w={w} name={place.name} s={s} onDone={() => setBoot(false)} />;
  return (
    <VoiceCfg.Provider value={cfg}>
      <Scene c={v?.live ?? null} fx={s.fx} />
      <div className="app">
        <header className="top"><Emblem size={30} /><button className="where" onClick={() => setSheet('places')} aria-label={`Lokacija ${place.name}, spremeni`}><b>{place.name}</b><small>{place.region}</small></button>
          <button className="fresh" onClick={() => w.refresh()} disabled={w.loading} data-stale={dark || !w.online || !!w.error} aria-label="Osveži napoved"><span>{w.loading ? 'osvežujem' : v ? `${dark && savedAt.slice(0, 10) !== v.now.slice(0, 10) ? dateSl(savedAt) + ' ' : ''}${clock(savedAt)}` : 'osveži'}</span><Icon n="refresh" size={18} /></button>
          {track && <button className="round" data-on={s.music} aria-pressed={s.music} aria-label="Glasba v ozadju" onClick={() => setS((x) => ({ ...x, music: !x.music }))}><Icon n="music" /></button>}
          <button className="round" aria-label="Sistem in nastavitve" onClick={() => setSheet('sys')}><Icon n="gear" /></button></header>
        <nav className="tabs" aria-label="Pogledi">{TABS.map(([k, n]) => <button key={k} aria-current={tab === k ? 'page' : undefined} onClick={() => go(k)}><Icon n={k} /><span>{n}</span></button>)}</nav>
        <main>
          {v && (dark || w.error || !w.online) && <div className="stale" role="status"><b>{dark ? 'Shranjena napoved' : 'Brez osvežitve'}</b><span>{w.online ? w.error ?? 'Podatki so starejši od 90 minut.' : 'Ni povezave.'} Pridobljeno {dateSl(savedAt)} ob {clock(savedAt)}{dark ? '; vrednosti za zdaj so iz napovedi, ne iz trenutnega stanja' : ''}.</span></div>}
          {tab === 'chat' ? <ChatView v={v} sir={s.sir} humour={s.humour} lang={s.lang} mic={s.mic} onHear={setHear} places={places} log={log} setLog={setLog} session={session.current} onDay={(d) => go('week', d)} onPlace={setPlace} />
            : !v ? <div className="empty"><Emblem size={56} />{w.loading ? <p>Berem nebo nad krajem {place.name} …</p> : <><p>{w.error ?? 'Shranjena napoved je potekla.'}</p><p className="note">Izmišljenih vrednosti ne prikazujem. Ko bo vir spet dosegljiv, osvežite napoved.</p><button className="speak wide" onClick={() => w.refresh()}><Icon n="refresh" /><span>Poskusi znova</span></button></>}</div>
              : tab === 'now' ? <NowView v={v} sir={s.sir} humour={s.humour} /> : tab === 'week' ? <WeekView v={v} focus={focus} /> : tab === 'plan' ? <PlanView v={v} /> : <Suspense fallback={<p className="lede">Odpiram zemljevid …</p>}><MapView v={v} fx={s.fx} /></Suspense>}
        </main>
      </div>
      {intro !== 'idle' && intro !== 'loading' && !boot && <button className="hush" onClick={stopIntro}>Ustavi zvok</button>}
      {sheet === 'places' && <PlacesSheet place={place} favs={favs} setFavs={setFavs} choose={(p) => { setPlace(p); session.current = newSession(memory); }} auto={(b) => setS((x) => ({ ...x, autoLoc: b }))} moving={s.fx === 'full'} onClose={() => setSheet(null)} />}
      {sheet === 'sys' && <SettingsSheet s={s} set={setS} w={w} place={place} geo={geo} install={install} onClose={() => setSheet(null)} onBoot={() => { setSheet(null); setBoot(true); }} />}
    </VoiceCfg.Provider>);
}
