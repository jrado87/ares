/** Predvajalnik glasovnega paketa. Paket se prenese ob prvi uporabi in ostane v predpomnilniku naprave. */
import { useSyncExternalStore } from 'react';
import { stopIntro } from './intro';
import { forLang, type Lang } from '../personality/engine';
export type { Lang };
type Index = { size: number; clips: Record<string, [number, number]> };
export interface VoiceState { status: 'idle' | 'loading' | 'ready' | 'error'; progress: number; speaking: boolean; loaded: Lang[]; error?: string }
let state: VoiceState = { status: 'idle', progress: 0, speaking: false, loaded: [] };
const subs = new Set<() => void>();
const set = (p: Partial<VoiceState>) => { state = { ...state, ...p }; subs.forEach((f) => f()); };
export const useSpeaking = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => state.speaking);
export const useVoice = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => state);

const BASE = `${import.meta.env.BASE_URL}voice/`, CACHE = 'ares-voice-v2';
const packs = new Map<Lang, { index: Index; pack: Blob }>(), pending = new Map<Lang, Promise<void>>(); let run = 0;
// Paketi starejših različic samo zasedajo prostor.
if ('caches' in window) void caches.keys().then((ks) => ks.filter((k) => k.startsWith('ares-voice-') && k !== CACHE).forEach((k) => caches.delete(k))).catch(() => {});
let audio: HTMLAudioElement | null = null;

async function cachedFetch(name: string, onProgress?: (n: number) => void): Promise<Blob> {
  const url = new URL(BASE + name, location.href).href;
  const c = 'caches' in window ? await caches.open(CACHE).catch(() => null) : null;
  const hit = await c?.match(url); if (hit) return hit.blob();
  const res = await fetch(url); if (!res.ok || !res.body) throw new Error('Glasovnega paketa ni bilo mogoče prenesti.');
  const parts: Uint8Array<ArrayBuffer>[] = []; let n = 0; const rd = res.body.getReader();
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value as Uint8Array<ArrayBuffer>); n += value.length; onProgress?.(n); }
  const blob = new Blob(parts, { type: res.headers.get('content-type') ?? '' });
  await c?.put(url, new Response(blob)).catch(() => {});
  return blob;
}
export function prepare(lang: Lang): Promise<void> {
  if (packs.has(lang)) { set({ status: 'ready', error: undefined }); return Promise.resolve(); }
  const now = pending.get(lang); if (now) return now;
  const job = (async () => {
    set({ status: 'loading', progress: 0, error: undefined });
    try {
      const index = JSON.parse(await (await cachedFetch(`${lang}/index.json`)).text()) as Index;
      const pack = await cachedFetch(`${lang}/voice.bin`, (n) => set({ progress: Math.min(1, n / index.size) }));
      if (pack.size !== index.size) { await caches?.delete(CACHE); throw new Error('Glasovni paket ni popoln. Poskusite znova.'); }
      packs.set(lang, { index, pack }); set({ status: 'ready', progress: 1, loaded: [...packs.keys()] });
    } catch (e) { set({ status: 'error', error: navigator.onLine ? (e as Error).message : 'Za prvi prenos glasu je potrebna povezava.' }); throw e; } finally { pending.delete(lang); }
  })();
  pending.set(lang, job); return job;
}
const SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=';
export function stop() { run++; audio?.pause(); set({ speaking: false }); }

/** Pokličite iz uporabnikovega dotika: mobilni brskalniki sicer zvok zadržijo. */
export async function speak(ids: string[], rate: number, lang: Lang) {
  stop(); if (!ids.length) return; stopIntro(); const me = run;
  audio ??= new Audio(); audio.src = SILENCE; void audio.play().catch(() => {});
  try { await prepare(lang); } catch { return; }
  if (me !== run) return; set({ speaking: true, error: undefined }); const { index, pack } = packs.get(lang)!;
  for (const id of ids) {
    const at = index.clips[forLang(id, lang)]; if (!at || me !== run) continue;
    const url = URL.createObjectURL(pack.slice(at[0], at[0] + at[1], 'audio/mpeg'));
    try {
      audio.src = url; audio.preservesPitch = true; audio.defaultPlaybackRate = rate; audio.playbackRate = rate;
      await new Promise<void>((ok, no) => { audio!.onended = () => ok(); audio!.onpause = () => { if (me !== run) ok(); }; audio!.onerror = () => no(new Error('Posnetka ni mogoče predvajati.')); audio!.play().catch(no); });
    } catch (e) { if (me === run) set({ speaking: false, error: (e as Error).name === 'NotAllowedError' ? 'Brskalnik je zvok zadržal. Dotaknite se zaslona in poskusite znova.' : (e as Error).message }); URL.revokeObjectURL(url); return; }
    URL.revokeObjectURL(url);
    if (me !== run) return;
    await new Promise((r) => setTimeout(r, 170 / rate));
  }
  if (me === run) set({ speaking: false });
}
/** Velikost paketov v MB, za opis v nastavitvah. */
export const voiceSize: Record<Lang, number> = { en: 24, sl: 22 };
