/** Uporabnikova skladba v ozadju. Datoteka ostane v shrambi brskalnika na napravi in se nikamor ne pošlje. */
import { useSyncExternalStore } from 'react';
import { readOwn, saveOwnFile } from './ownfile';
const BOX = 'ares-moja-skladba';
/** Med govorom ostane petina izbrane glasnosti. */
const DUCK = .2;

/** waiting: brskalnik čaka na dotik; error: skladbe ni v shrambi ali je ni mogoče predvajati. */
export type MusicStatus = 'off' | 'playing' | 'waiting' | 'error';
let status: MusicStatus = 'off'; const subs = new Set<() => void>();
const set = (s: MusicStatus) => { if (s !== status) { status = s; subs.forEach((f) => f()); } };
export const useMusic = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => status);

let audio: HTMLAudioElement | null = null, url = '', want = false, level = .35, duck = false, fader: ReturnType<typeof setInterval> | undefined, busy = false, onStop = () => {};
/** Kaj storiti, ko glasbo ustavi telefon (obvestilo, slušalke). */
export const onMusicStopped = (f: () => void) => { onStop = f; };

function fade() {
  clearInterval(fader);
  fader = setInterval(() => {
    if (!audio) return clearInterval(fader);
    const goal = want ? level * (duck ? DUCK : 1) : 0, d = goal - audio.volume;
    if (Math.abs(d) > .01) { audio.volume = Math.max(0, Math.min(1, audio.volume + d * .22)); return; }
    audio.volume = goal; clearInterval(fader); if (!want) audio.pause();
  }, 50);
}
async function play() {
  if (busy) return; busy = true;
  try {
    if (!audio) {
      const f = await readOwn(BOX); if (!f) return set('error');
      url = URL.createObjectURL(f); audio = new Audio(url); audio.loop = true; audio.volume = 0;
      audio.onpause = () => { if (want && !document.hidden) { want = false; set('off'); onStop(); } }; audio.onerror = () => set('error');
    }
    if (!want || document.hidden) return;
    await audio.play(); if (want) { set('playing'); fade(); } else audio.pause();
  } catch (e) { if (want) { if ((e as Error).name === 'NotAllowedError') { set('waiting'); addEventListener('pointerup', touch, { once: true }); } else if ((e as Error).name !== 'AbortError') set('error'); } } finally { busy = false; if (want && status === 'off' && audio?.paused && !document.hidden) void play(); }
}
const touch = () => { if (want) void play(); };
document.addEventListener('visibilitychange', () => { if (!want) return; if (document.hidden) audio?.pause(); else void play(); });

export function setMusic(o: { on: boolean; level: number; duck: boolean }) {
  level = o.level; duck = o.duck;
  if (o.on !== want) { want = o.on; if (want) void play(); else { removeEventListener('pointerup', touch); set('off'); } }
  if (audio) fade();
}
function drop() { const a = audio; audio = null; clearInterval(fader); if (a) { a.onpause = a.onerror = null; a.pause(); } if (url) URL.revokeObjectURL(url); url = ''; want = false; set('off'); }

export async function saveTrack(f: File): Promise<void> { await saveOwnFile(BOX, f, 60); drop(); }
export async function removeTrack() { drop(); await caches.delete(BOX); }
