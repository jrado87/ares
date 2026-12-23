/** Zvok ob zagonu in pozdrav po njem. Oba zvoka sta izvirna in priložena aplikaciji. */
import { useSyncExternalStore } from 'react';
export type Intro = 'chime' | 'rock' | 'off';
export interface IntroOptions { kind: Intro; voice: boolean; lang: 'en' | 'sl'; sir: boolean }
export const INTROS: Record<Intro, { sl: string; hint: string }> = {
  chime: { sl: 'Zagon velikega stroja', hint: 'Dvanajst sekund' }, rock: { sl: 'Rockovski uvod', hint: 'Izviren kitarski rif, trinajst sekund' }, off: { sl: 'Brez zvoka', hint: 'Hiter zagon, tudi brez pozdrava' },
};
/** Sekunda, ko zvok izzveneva: zagonski zaslon se umakne in spregovori ARES. */
const CUE: Record<Exclude<Intro, 'off'>, number> = { chime: 11.2, rock: 12 };
const LEVEL = .8;

/** loading: nalaga; blocked: brskalnik čaka na dotik; playing: zagonski zvok; greeting: pozdrav. */
export type IntroStatus = 'idle' | 'loading' | 'blocked' | 'playing' | 'greeting';
let status: IntroStatus = 'idle'; const subs = new Set<() => void>();
const set = (s: IntroStatus) => { if (s !== status) { status = s; subs.forEach((f) => f()); } };
export const useIntro = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => status);

let run = 0, sound: HTMLAudioElement | null = null, voice: HTMLAudioElement | null = null, timer: ReturnType<typeof setTimeout> | undefined, urls: string[] = [], cue = 0;
export function stopIntro() {
  run++; clearTimeout(timer); sound?.pause(); voice?.pause(); sound = voice = null; urls.forEach((u) => URL.revokeObjectURL(u)); urls = []; set('idle');
}
const element = async (name: string) => {
  const r = await fetch(`${import.meta.env.BASE_URL}sound/${name}.mp3`); if (!r.ok) throw new Error('Zvoka ni bilo mogoče naložiti.');
  const u = URL.createObjectURL(await r.blob()), a = new Audio(u); urls.push(u); a.preload = 'auto'; a.volume = LEVEL; return a;
};

/** Poskusi predvajati. Če brskalnik zvok zadrži do prvega dotika, ostane v stanju »blocked«; nato ga iz dotika sproži resumeIntro. */
export async function startIntro(o: IntroOptions): Promise<void> {
  stopIntro(); if (o.kind === 'off') return; const me = run; set('loading');
  try {
    const [a, b] = await Promise.all([element(o.kind === 'rock' ? 'rock' : 'zagon'), o.voice ? element(o.lang === 'sl' ? 'pozdrav-sl' : o.sir ? 'pozdrav-en-sir' : 'pozdrav-en').catch(() => null) : null]);
    if (me !== run) return; sound = a; voice = b; cue = CUE[o.kind]; await begin(me);
  } catch { if (me === run) stopIntro(); }
}
async function begin(me: number) {
  const a = sound!;
  try { await a.play(); } catch (e) { if (me !== run) return; if ((e as Error).name !== 'NotAllowedError') throw e; set('blocked'); return; }
  if (me !== run) { a.pause(); return; }
  set('playing');
  timer = setTimeout(() => {
    if (me !== run) return; const v = voice; if (!v) return stopIntro();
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
