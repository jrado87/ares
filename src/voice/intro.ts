/** Zvok ob zagonu: priložen izvirni zvok ali skladba, ki jo uporabnik izbere sam. Ta ostane v shrambi brskalnika na napravi in se nikamor ne pošlje. */
import { useSyncExternalStore } from 'react';
export type Intro = 'chime' | 'rock' | 'own' | 'off';
export interface IntroOptions { kind: Intro; voice: boolean; lang: 'en' | 'sl'; sir: boolean }
export const INTROS: Record<Intro, { sl: string; hint: string }> = {
  chime: { sl: 'Zagonski zvok', hint: 'Štiri sekunde' }, rock: { sl: 'Rockovski uvod', hint: 'Izviren kitarski rif, devet sekund' },
  own: { sl: 'Moja skladba', hint: 'Prvih 20 sekund; datoteka ostane samo na tej napravi' }, off: { sl: 'Brez zvoka', hint: 'Tudi brez pozdrava' },
};
/** Kdaj po začetku spregovori ARES in koliko časa glasba traja (s). */
const CUE: Record<Exclude<Intro, 'off'>, { greet: number; max: number }> = { chime: { greet: 2.6, max: 5 }, rock: { greet: 7.4, max: 10 }, own: { greet: 4, max: 20 } };
const LEVEL = .75, DUCK = .22, BOX = 'ares-moja-skladba', KEY = 'moja-skladba', MAX_MB = 40;

export type IntroStatus = 'idle' | 'playing' | 'blocked';
let status: IntroStatus = 'idle'; const subs = new Set<() => void>();
const set = (s: IntroStatus) => { if (s !== status) { status = s; subs.forEach((f) => f()); } };
export const useIntro = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => status);

let run = 0, music: HTMLAudioElement | null = null, voice: HTMLAudioElement | null = null, timer: ReturnType<typeof setInterval> | undefined, urls: string[] = [];
export function stopIntro() {
  run++; clearInterval(timer); music?.pause(); voice?.pause(); music = voice = null; urls.forEach((u) => URL.revokeObjectURL(u)); urls = []; set('idle');
}
const file = async (name: string) => { const r = await fetch(`${import.meta.env.BASE_URL}sound/${name}.mp3`); if (!r.ok) throw new Error('Zvoka ni bilo mogoče naložiti.'); return r.blob(); };
const element = (b: Blob) => { const u = URL.createObjectURL(b); urls.push(u); const a = new Audio(u); a.preload = 'auto'; return a; };

/** Poskusi predvajati. Če brskalnik zvok zadrži do prvega dotika, vrne stanje »blocked«; nato ga iz dotika sproži resumeIntro. */
export async function startIntro(o: IntroOptions): Promise<void> {
  stopIntro(); if (o.kind === 'off') return; const me = run;
  try {
    const [track, hello] = await Promise.all([o.kind === 'own' ? ownTrack() : file(o.kind === 'rock' ? 'rock' : 'zagon'), o.voice ? file(o.lang === 'sl' ? 'pozdrav-sl' : o.sir ? 'pozdrav-en-sir' : 'pozdrav-en').catch(() => null) : null]);
    if (me !== run || !track) return;
    music = element(track); music.volume = LEVEL; voice = hello && element(hello); await begin(CUE[o.kind], me);
  } catch { if (me === run) stopIntro(); }
}
let cue = CUE.chime;
async function begin(c: typeof cue, me: number) {
  cue = c; const m = music!, v = voice;
  try { await m.play(); } catch (e) { if (me !== run) return; if ((e as Error).name !== 'NotAllowedError') throw e; set('blocked'); return; }
  if (me !== run) { m.pause(); return; }
  set('playing'); let spoken = false; const t0 = performance.now(); clearInterval(timer);
  timer = setInterval(() => {
    const t = (performance.now() - t0) / 1000, talking = !!v && spoken && !v.ended && !v.paused;
    if (v && !spoken && t >= c.greet) { spoken = true; void v.play().catch(() => {}); }
    // Med pozdravom glasbo stišamo, zadnji dve sekundi pa izzveni.
    const goal = Math.min(talking ? DUCK : LEVEL, LEVEL * Math.max(0, (c.max - t) / 2)); m.volume = Math.max(0, Math.min(1, m.volume + (goal - m.volume) * .3));
    if ((t >= c.max || m.ended) && (!v || (spoken && !talking))) stopIntro();
  }, 60);
}
/** Pokličite neposredno iz dotika. */
export function resumeIntro() {
  if (status !== 'blocked' || !music) return; const me = run;
  // Safari dovoli poznejše predvajanje le elementu, ki se je oglasil že med dotikom.
  if (voice) { const v = voice; v.muted = true; void v.play().then(() => { v.pause(); v.currentTime = 0; v.muted = false; }).catch(() => { v.muted = false; }); }
  void begin(cue, me).catch(() => stopIntro());
}

async function ownTrack(): Promise<Blob | null> { const r = 'caches' in window ? await (await caches.open(BOX)).match(KEY) : undefined; return r ? r.blob() : null; }
export async function saveOwn(f: File): Promise<void> {
  if (f.size > MAX_MB * 1e6) throw new Error(`Datoteka je prevelika. Največ je ${MAX_MB} MB.`);
  const u = URL.createObjectURL(f);
  try { await new Promise<void>((ok, no) => { const a = new Audio(); a.preload = 'metadata'; a.onloadedmetadata = () => ok(); a.onerror = () => no(new Error('Te datoteke brskalnik ne zna predvajati. Izberite MP3, M4A, OGG ali WAV.')); a.src = u; }); } finally { URL.revokeObjectURL(u); }
  try { await (await caches.open(BOX)).put(KEY, new Response(f, { headers: { 'content-type': f.type || 'audio/mpeg' } })); } catch { throw new Error('Skladbe ni bilo mogoče shraniti. Morda na napravi zmanjkuje prostora.'); }
}
export const removeOwn = () => caches.delete(BOX);
