/** Zvok ob zagonu in pozdrav po njem. Zvoki so priloženi, svojega lahko uporabnik izbere na telefonu. */
import { useSyncExternalStore } from 'react';
import { analyse, FPS, type Levels } from './levels';
import { readOwn, saveOwnFile } from './ownfile';
export type Intro = 'start' | 'machine' | 'rock' | 'mine' | 'off';
export interface IntroOptions { kind: Intro; voice: boolean; lang: 'en' | 'sl'; sir: boolean }
export const INTROS: Record<Intro, { sl: string; hint: string }> = {
  start: { sl: 'Zagon sistema', hint: 'Šestnajst sekund' }, machine: { sl: 'Zagon velikega stroja', hint: 'Dvanajst sekund' }, rock: { sl: 'Rockovski uvod', hint: 'Izviren kitarski rif, trinajst sekund' }, mine: { sl: 'Moj zvok', hint: 'Datoteka z vaše naprave' }, off: { sl: 'Brez zvoka', hint: 'Hiter zagon, tudi brez pozdrava' },
};
/** Sekunda, ko zvok izzveneva: zagonski zaslon se umakne in spregovori ARES. */
const CUE = { start: 15.7, machine: 11.2, rock: 12 }, FILE = { start: 'start', machine: 'zagon', rock: 'rock' };
const LEVEL = .8;
/** Svoj zvok predvajamo največ pol minute in ga na koncu stišamo. */
const MINE = 'ares-moj-zagon', MINE_MAX = 30, FADE = 1.2;
export const saveMine = (f: File) => saveOwnFile(MINE, f, 20);
export const removeMine = () => caches.delete(MINE);

/** loading: nalaga; blocked: brskalnik čaka na dotik; playing: zagonski zvok; greeting: pozdrav. */
export type IntroStatus = 'idle' | 'loading' | 'blocked' | 'playing' | 'greeting';
let status: IntroStatus = 'idle'; const subs = new Set<() => void>();
const set = (s: IntroStatus) => { if (s !== status) { status = s; subs.forEach((f) => f()); } };
export const useIntro = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => status);

let run = 0, sound: HTMLAudioElement | null = null, voice: HTMLAudioElement | null = null, timer: ReturnType<typeof setTimeout> | undefined, urls: string[] = [], cue = 0, fade = false, levels: Levels | null = null;
export function stopIntro() {
  run++; clearTimeout(timer); clearInterval(fader); levels = null; sound?.pause(); voice?.pause(); sound = voice = null; urls.forEach((u) => URL.revokeObjectURL(u)); urls = []; set('idle');
}
let fader: ReturnType<typeof setInterval> | undefined;
const bundled = async (name: string) => {
  const r = await fetch(`${import.meta.env.BASE_URL}sound/${name}.mp3`); if (!r.ok) throw new Error('Zvoka ni bilo mogoče naložiti.'); return r.blob();
};
const element = (b: Blob) => { const u = URL.createObjectURL(b), a = new Audio(u); urls.push(u); a.preload = 'auto'; a.volume = LEVEL; return a; };
const length = (a: HTMLAudioElement) => new Promise<number>((ok) => { const done = () => ok(Number.isFinite(a.duration) ? Math.min(a.duration, MINE_MAX) : MINE_MAX); if (a.readyState) return done(); a.onloadedmetadata = done; a.onerror = () => ok(0); });

/** Trenutek predvajanja za zagonsko animacijo: delež zvoka in izmerjena glasnost nizkih, srednjih in visokih tonov. */
export function introFrame() {
  if (status !== 'playing' || !sound) return null; const i = Math.floor(sound.currentTime * FPS), at = (b?: Float32Array) => b?.[i] ?? 0;
  return { p: Math.min(1, sound.currentTime / cue), low: at(levels?.low), mid: at(levels?.mid), high: at(levels?.high), measured: !!levels };
}

/** Poskusi predvajati. Če brskalnik zvok zadrži do prvega dotika, ostane v stanju »blocked«; nato ga iz dotika sproži resumeIntro. */
export async function startIntro(o: IntroOptions): Promise<void> {
  stopIntro(); if (o.kind === 'off') return; const me = run; set('loading');
  try {
    const own = o.kind === 'mine' ? await readOwn(MINE).catch(() => null) : null, kind = o.kind in FILE ? o.kind as keyof typeof FILE : 'start';
    const [a, b] = await Promise.all([own ?? bundled(FILE[kind]), o.voice ? bundled(o.lang === 'sl' ? 'pozdrav-sl' : o.sir ? 'pozdrav-en-sir' : 'pozdrav-en').catch(() => null) : null]);
    if (me !== run) return; sound = element(a); voice = b && element(b); fade = !!own;
    void analyse(a, MINE_MAX).then((l) => { if (me === run) levels = l; }).catch(() => {});
    if (own) { const d = await length(sound); if (me !== run) return; if (!d) return stopIntro(); cue = Math.max(.5, d - .2); } else cue = CUE[kind];
    await begin(me);
  } catch { if (me === run) stopIntro(); }
}
async function begin(me: number) {
  const a = sound!;
  try { await a.play(); } catch (e) { if (me !== run) return; if ((e as Error).name !== 'NotAllowedError') throw e; set('blocked'); return; }
  if (me !== run) { a.pause(); return; }
  set('playing');
  // Stišanje sledi dejanskemu času posnetka, zato ga kratek zastoj ne prehiti.
  if (fade) fader = setInterval(() => { a.volume = LEVEL * Math.max(0, Math.min(1, (cue - a.currentTime) / FADE)); }, 40);
  timer = setTimeout(() => {
    if (me !== run) return; clearInterval(fader); if (fade) a.pause(); const v = voice; if (!v) return stopIntro();
    set('greeting'); const end = () => { if (me === run) stopIntro(); }; v.onended = end; v.onerror = end; v.play().catch(end);
  }, cue * 1000);
}
/** Pokličite neposredno iz dotika. */
export function resumeIntro() {
  if (status !== 'blocked' || !sound) return; const me = run;
  // Safari dovoli poznejše predvajanje le elementu, ki se je oglasil že med dotikom.
  if (voice) { const v = voice; v.muted = true; void v.play().then(() => { v.pause(); v.currentTime = 0; v.muted = false; }).catch(() => { v.muted = false; }); }
  void begin(me).catch(() => stopIntro());
}
