import { getJson } from './weather';
export const merc = (lat: number, lon: number): [number, number] => { const s = Math.sin((Math.max(-85, Math.min(85, lat)) * Math.PI) / 180); return [(lon + 180) / 360, .5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)]; };
export const unmerc = (x: number, y: number): [number, number] => [(Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI, (((x * 360) % 360) + 360) % 360 - 180];
export const NX = 8, NY = 7;
/** Mreža vrednosti vremenskega modela, enakomerna v projekciji Mercator. */
export interface Field { key: string; x0: number; y0: number; x1: number; y1: number; times: string[]; temp: Float32Array[]; mm: Float32Array[]; cloud: Float32Array[]; u: Float32Array[]; v: Float32Array[]; gust: Float32Array[]; at: number }
const cache = new Map<string, Field>();
export async function fetchField(cx: number, cy: number, w: number, h: number): Promise<Field> {
  const key = [cx, cy, w].map((n) => n.toFixed(4)).join(), hit = cache.get(key); if (hit && Date.now() - hit.at < 36e5) return hit;
  const x0 = cx - w * .62, x1 = cx + w * .62, y0 = Math.max(.02, cy - h * .62), y1 = Math.min(.98, cy + h * .62), la: string[] = [], lo: string[] = [];
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const [a, b] = unmerc(x0 + ((x1 - x0) * i) / (NX - 1), y0 + ((y1 - y0) * j) / (NY - 1)); la.push(a.toFixed(3)); lo.push(b.toFixed(3)); }
  const r = await getJson(`https://api.open-meteo.com/v1/forecast?latitude=${la}&longitude=${lo}&hourly=temperature_2m,precipitation,cloud_cover,wind_speed_10m,wind_direction_10m,wind_gusts_10m&timezone=GMT&forecast_days=3&wind_speed_unit=kmh`, 20000);
  if (!Array.isArray(r) || r.length !== NX * NY) throw new Error('Mreža modela ni popolna.');
  const T = r[0].hourly.time.length, now = new Date().toISOString().slice(0, 13), i0 = Math.max(0, r[0].hourly.time.findIndex((t: string) => t.slice(0, 13) === now)), idx = Array.from({ length: Math.min(48, T - i0) }, (_, i) => i0 + i);
  const pick = (f: (h: any, t: number) => number) => idx.map((t) => Float32Array.from(r, (p: any) => f(p.hourly, t) ?? NaN)), rad = Math.PI / 180;
  const f: Field = { key, x0, x1, y0, y1, at: Date.now(), times: idx.map((t) => r[0].hourly.time[t]), temp: pick((h, t) => h.temperature_2m[t]), mm: pick((h, t) => h.precipitation[t]), cloud: pick((h, t) => h.cloud_cover[t]), gust: pick((h, t) => h.wind_gusts_10m[t]),
    u: pick((h, t) => -Math.sin(h.wind_direction_10m[t] * rad) * h.wind_speed_10m[t]), v: pick((h, t) => Math.cos(h.wind_direction_10m[t] * rad) * h.wind_speed_10m[t]) };
  cache.set(key, f); if (cache.size > 12) cache.delete(cache.keys().next().value!);
  return f;
}
export function sample(f: Field, a: Float32Array, x: number, y: number) {
  const i = Math.max(0, Math.min(NX - 1.001, ((x - f.x0) / (f.x1 - f.x0)) * (NX - 1))), j = Math.max(0, Math.min(NY - 1.001, ((y - f.y0) / (f.y1 - f.y0)) * (NY - 1))), a0 = i | 0, b0 = j | 0, s = i - a0, t = j - b0, k = b0 * NX + a0;
  return (a[k] * (1 - s) + a[k + 1] * s) * (1 - t) + (a[k + NX] * (1 - s) + a[k + NX + 1] * s) * t;
}
export interface Radar { host: string; frames: { time: number; path: string }[] }
export async function fetchRadar(): Promise<Radar> {
  const r = await getJson('https://api.rainviewer.com/public/weather-maps.json');
  if (!r?.host || !r?.radar?.past?.length) throw new Error('Radar trenutno nima posnetkov.');
  return { host: r.host, frames: r.radar.past };
}
type Stop = [number, number, number, number, number];
/** Temperatura ima nevtralno sredino pri 12 °C; padavine, veter in oblaki so enobarvne lestvice. */
export const RAMPS: Record<'temp' | 'mm' | 'cloud' | 'wind', { stops: Stop[]; ticks: number[]; unit: string }> = {
  temp: { unit: '°C', ticks: [-10, 0, 12, 24, 35], stops: [[-15, 60, 110, 255, .8], [0, 44, 130, 205, .66], [12, 88, 104, 118, .5], [24, 205, 120, 48, .66], [38, 255, 190, 135, .85]] },
  mm: { unit: 'mm/h', ticks: [.1, 1, 4, 10], stops: [[0, 40, 120, 220, 0], [.1, 40, 120, 220, .2], [1, 45, 150, 235, .6], [4, 110, 215, 245, .78], [12, 235, 252, 255, .92]] },
  cloud: { unit: '%', ticks: [0, 50, 100], stops: [[0, 170, 195, 215, 0], [50, 150, 175, 200, .28], [100, 205, 222, 235, .7]] },
  wind: { unit: 'km/h', ticks: [10, 30, 60, 90], stops: [[0, 25, 60, 120, .12], [20, 35, 95, 190, .4], [45, 50, 160, 235, .62], [90, 190, 240, 252, .85]] },
};
export function color(k: keyof typeof RAMPS, v: number): [number, number, number, number] {
  const s = RAMPS[k].stops; if (!Number.isFinite(v)) return [0, 0, 0, 0]; if (v <= s[0][0]) return s[0].slice(1) as any;
  for (let i = 1; i < s.length; i++) if (v <= s[i][0]) { const t = (v - s[i - 1][0]) / (s[i][0] - s[i - 1][0]); return [1, 2, 3, 4].map((c) => s[i - 1][c] + (s[i][c] - s[i - 1][c]) * t) as any; }
  return s[s.length - 1].slice(1) as any;
}
