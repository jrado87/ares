import { useCallback, useEffect, useRef, useState } from 'react';
import type { Forecast, Place, View } from './types';
import type { Level, Memory } from '../personality/engine';
import type { Intro } from '../voice/intro';
import { FRESH_MIN, fetchForecast, makeView } from './weather';

export const KOPER: Place = { id: 'koper', name: 'Koper', region: 'Slovenska Istra', lat: 45.5481, lon: 13.7302 };
export interface Settings { voice: boolean; rate: number; voiceAlerts: boolean; boot: boolean; fx: 'full' | 'calm' | 'off'; sir: boolean; humour: Level; lang: 'en' | 'sl'; autoLoc: boolean; mic: boolean; intro: Intro; introName: string; mineName: string; music: boolean; musicLevel: number }
export const DEFAULTS: Settings = { voice: true, rate: 1, voiceAlerts: false, boot: true, fx: 'full', sir: true, humour: 'sarcastic', lang: 'en', autoLoc: false, mic: false, intro: 'start', introName: '', mineName: '', music: true, musicLevel: .35 };

export function load<T>(key: string, fallback: T): T { try { const s = localStorage.getItem('ares.' + key); return s ? JSON.parse(s) : fallback; } catch { return fallback; } }
export function save(key: string, value: unknown) { try { localStorage.setItem('ares.' + key, JSON.stringify(value)); return true; } catch { return false; } }

export function useStored<T>(key: string, init: T): [T, (v: T | ((p: T) => T)) => void] {
  const [v, set] = useState<T>(() => { const x = load(key, init); return init && typeof init === 'object' && !Array.isArray(init) ? { ...init, ...x } : x; });
  useEffect(() => { save(key, v); }, [key, v]);
  return [v, set];
}

/** Nazadnje uporabljeni odzivi, skupni vsem pogledom in obstojni med zagoni. */
export const memory: Memory = { recent: load<string[]>('recentQuips', []), save: (ids) => { save('recentQuips', ids); } };

/** Zadnjih šest krajev; najstarejši se umakne. */
const CACHE = 'forecasts.v1';
const cached = (id: string) => load<Record<string, Forecast>>(CACHE, {})[id];
function remember(fc: Forecast) {
  const all = { ...load<Record<string, Forecast>>(CACHE, {}), [fc.place.id]: fc };
  const keep = Object.values(all).sort((a, b) => b.fetchedAt - a.fetchedAt).slice(0, 6);
  return save(CACHE, Object.fromEntries(keep.map((f) => [f.place.id, f])));
}
export const cacheCount = () => Object.keys(load<Record<string, Forecast>>(CACHE, {})).length;

export interface WeatherState { view: View | null; loading: boolean; error: string | null; online: boolean; lastSuccess: number | null; stored: boolean; refresh: () => void }
export function useWeather(place: Place): WeatherState {
  const [fc, setFc] = useState<Forecast | null>(() => cached(place.id) ?? null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [online, setOnline] = useState(navigator.onLine);
  const [stored, setStored] = useState(!!fc);
  const [tick, setTick] = useState(Date.now());
  const wanted = useRef(place.id);
  const pull = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const f = await fetchForecast(place);
      if (wanted.current !== place.id) return;
      setFc(f); setStored(remember(f)); setTick(Date.now()); setOnline(true);
    } catch (e) {
      if (wanted.current !== place.id) return;
      setError(!navigator.onLine ? 'Ni internetne povezave.' : e instanceof TypeError ? 'Vremenski vir ni dosegljiv.' : (e as Error).name === 'TimeoutError' ? 'Vremenski vir se ne odziva.' : (e as Error).message);
    } finally { if (wanted.current === place.id) setLoading(false); }
  }, [place]);

  useEffect(() => {
    wanted.current = place.id;
    const c = cached(place.id) ?? null; setFc(c); setStored(!!c); setTick(Date.now());
    if (!c || Date.now() - c.fetchedAt > 15 * 60000) void pull();
  }, [place, pull]);

  const last = useRef(0); last.current = fc?.fetchedAt ?? 0;
  useEffect(() => {
    const check = () => { setTick(Date.now()); if (!document.hidden && navigator.onLine && Date.now() - last.current > 20 * 60000) void pull(); };
    const up = () => { setOnline(true); void pull(); }, down = () => setOnline(false);
    const t = setInterval(check, 60000);
    addEventListener('online', up); addEventListener('offline', down); document.addEventListener('visibilitychange', check);
    return () => { clearInterval(t); removeEventListener('online', up); removeEventListener('offline', down); document.removeEventListener('visibilitychange', check); };
  }, [pull]);

  return { view: fc && fc.place.id === place.id ? makeView(fc, Math.max(tick, fc.fetchedAt)) : null, loading, error, online, lastSuccess: fc?.fetchedAt ?? null, stored, refresh: pull };
}
export const isStale = (v: View) => v.ageMin > FRESH_MIN;

export const locate = () => new Promise<{ lat: number; lon: number }>((ok, no) => {
  if (!navigator.geolocation) return no(new Error('Naprava ne podpira geolokacije.'));
  navigator.geolocation.getCurrentPosition((p) => ok({ lat: p.coords.latitude, lon: p.coords.longitude }),
    (e) => no(new Error(e.code === 1 ? 'Dostop do lokacije ni dovoljen. Kraj lahko poiščete ročno.' : 'Lokacije ni bilo mogoče določiti. Kraj lahko poiščete ročno.')), { maximumAge: 300000, timeout: 12000 });
});
export function km(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const r = Math.PI / 180, x = (b.lon - a.lon) * r * Math.cos(((a.lat + b.lat) / 2) * r), y = (b.lat - a.lat) * r;
  return Math.hypot(x, y) * 6371;
}
