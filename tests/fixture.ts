/** Umetni podatki samo za teste, v isti obliki, kot jih vrača Open-Meteo. */
import { parseForecast, makeView } from '../src/lib/weather.ts';
import type { Place, View } from '../src/lib/types';
export const KOPER: Place = { id: 'koper', name: 'Koper', region: 'Slovenska Istra', lat: 45.548, lon: 13.73 };
export interface DaySpec { t?: [number, number]; rain?: [number, number, number]; gust?: number; dir?: number; cloud?: number; code?: number; snow?: number }
export function rawFixture(start: string, spec: DaySpec[], nowHour = 9) {
  const H: any = { time: [] }, D: any = { time: [] };
  const push = (o: any, k: string, v: unknown) => (o[k] ??= []).push(v);
  spec.forEach((s, i) => {
    const d = new Date(start + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + i); const date = d.toISOString().slice(0, 10);
    const [lo, hi] = s.t ?? [12, 24]; let sum = 0, pm = 5;
    for (let h = 0; h < 24; h++) {
      const T = lo + (hi - lo) * Math.max(0, Math.sin(((h - 6) / 18) * Math.PI)), wet = s.rain && h >= s.rain[0] && h < s.rain[1], mm = wet ? s.rain![2] : 0, day = h >= 6 && h < 20;
      const g = (s.gust ?? 18) * (h >= 12 && h < 20 ? 1 : .8);
      sum += mm; if (wet) pm = 80;
      H.time.push(`${date}T${String(h).padStart(2, '0')}:00`);
      const row: any = { temperature_2m: T, apparent_temperature: T - g / 25, relative_humidity_2m: 60, dew_point_2m: T - 7, precipitation_probability: wet ? 80 : 5, precipitation: mm, snowfall: wet ? s.snow ?? 0 : 0,
        weather_code: wet ? s.code ?? 61 : (s.cloud ?? 20) > 80 ? 3 : 1, pressure_msl: 1015 - i, cloud_cover: wet ? 100 : s.cloud ?? 20, wind_speed_10m: g * .55, wind_direction_10m: s.dir ?? 220, wind_gusts_10m: g, uv_index: day ? 5 : 0, is_day: day ? 1 : 0, cape: 0, et0_fao_evapotranspiration: day ? .28 : 0 };
      for (const k in row) push(H, k, row[k]);
    }
    D.time.push(date);
    const row: any = { weather_code: s.rain ? s.code ?? 61 : (s.cloud ?? 20) > 80 ? 3 : 1, temperature_2m_max: hi, temperature_2m_min: lo, precipitation_probability_max: pm, precipitation_sum: sum, snowfall_sum: (s.snow ?? 0) * (s.rain ? s.rain[1] - s.rain[0] : 0),
      wind_speed_10m_max: (s.gust ?? 18) * .55, wind_gusts_10m_max: s.gust ?? 18, wind_direction_10m_dominant: s.dir ?? 220, uv_index_max: 5, sunrise: `${date}T06:05`, sunset: `${date}T19:55` };
    for (const k in row) push(D, k, row[k]);
  });
  const t = `${D.time[1]}T${String(nowHour).padStart(2, '0')}:00`, i = H.time.indexOf(t), c: any = { time: t };
  for (const k of ['temperature_2m', 'apparent_temperature', 'relative_humidity_2m', 'precipitation', 'weather_code', 'cloud_cover', 'pressure_msl', 'wind_speed_10m', 'wind_direction_10m', 'wind_gusts_10m', 'is_day']) c[k] = H[k][i];
  return { utc_offset_seconds: 7200, timezone: 'Europe/Ljubljana', current: c, hourly: H, daily: D };
}
/** Ponedeljek je »danes« (drugi zapis; prvi je včeraj). */
export function view(spec: DaySpec[], nowHour = 9, place = KOPER, ageMin = 5): View {
  const ms = Date.parse(`2026-06-01T${String(nowHour).padStart(2, '0')}:00:00Z`) - 7200e3;
  return makeView(parseForecast(rawFixture('2026-05-31', [{}, ...spec], nowHour), place, ms - ageMin * 60000), ms)!;
}
export const WEEK: DaySpec[] = [{ t: [9, 17], cloud: 75, gust: 28 }, { rain: [14, 20, 2], cloud: 90 }, { t: [10, 17], gust: 85, dir: 60 }, { t: [11, 21], cloud: 60 }, { gust: 45 }, { t: [14, 26], gust: 12 }, { t: [15, 27] }];
